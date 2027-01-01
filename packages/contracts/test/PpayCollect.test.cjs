const { expect } = require("chai");
const { ethers, fhevm, network } = require("hardhat");
const { FhevmType } = require("@fhevm/hardhat-plugin");

const UNIT = 1_000_000n;
const now = async () => (await ethers.provider.getBlock("latest")).timestamp;
const advance = async (timestamp) => {
  await network.provider.send("evm_setNextBlockTimestamp", [timestamp]);
  await network.provider.send("evm_mine");
};
async function rejects(promise) {
  let failed = false;
  try { await promise; } catch { failed = true; }
  expect(failed).to.equal(true);
}
async function proofFor(handle) {
  const proof = await fhevm.publicDecrypt([handle]);
  return [proof.clearValues[handle], proof.decryptionProof];
}
async function fixture() {
  const [beneficiary, alice, bob, outsider] = await ethers.getSigners();
  const token = await ethers.deployContract("TestConfidentialToken");
  const collect = await ethers.deployContract("PpayCollect", [await token.getAddress()]);
  const address = await collect.getAddress();
  const asset = await token.getAddress();
  for (const signer of [alice, bob]) {
    await (await token.mint(signer.address, 100n * UNIT)).wait();
    await (await token.connect(signer).setOperator(address, (await now()) + 3600)).wait();
  }
  async function encrypt(signer, amount) {
    const input = fhevm.createEncryptedInput(address, signer.address);
    input.add64(amount);
    const result = await input.encrypt();
    return [result.handles[0], result.inputProof];
  }
  async function create(target, duration = 300) {
    const salt = ethers.hexlify(ethers.randomBytes(32));
    const deadline = (await now()) + duration;
    const id = await collect.collectionIdFor(beneficiary.address, salt);
    await (await collect.createCollection(salt, deadline, ...await encrypt(beneficiary, target))).wait();
    return { id, deadline };
  }
  async function contribute(id, signer, amount) {
    await (await collect.connect(signer).contribute(id, ...await encrypt(signer, amount))).wait();
  }
  async function resolve({id, deadline}) {
    await advance(deadline);
    await (await collect.connect(outsider).close(id)).wait();
    const c = await collect.getCollection(id);
    const proof = await proofFor(c.check);
    await (await collect.connect(outsider).finalize(id, ...proof)).wait();
    return proof[0];
  }
  const decrypt = (handle, signer) => fhevm.userDecryptEuint(FhevmType.euint64, handle, address, signer);
  async function balance(signer) {
    const handle = await token.confidentialBalanceOf(signer.address);
    return handle === ethers.ZeroHash ? 0n : fhevm.userDecryptEuint(FhevmType.euint64, handle, asset, signer);
  }
  async function verifyPayout(id) {
    const c = await collect.getCollection(id);
    const proof = await proofFor(c.check);
    await (await collect.connect(outsider).finalizePayout(id, c.attempt, ...proof)).wait();
    return proof[0];
  }
  async function verifyRefund(id, signer) {
    const p = await collect.getContribution(id, signer.address);
    const proof = await proofFor(p.check);
    await (await collect.connect(outsider).finalizeRefund(id, signer.address, p.attempt, ...proof)).wait();
    return proof[0];
  }
  return { beneficiary, alice, bob, outsider, token, collect, create, contribute, resolve, decrypt, balance, verifyPayout, verifyRefund };
}

describe("PpayCollect", function () {
  it("resolves a confidential collection, isolates contributors and pays the beneficiary", async function () {
    const f = await fixture();
    const c = await f.create(20n * UNIT);
    await f.contribute(c.id, f.alice, 8n * UNIT);
    await f.contribute(c.id, f.bob, 15n * UNIT);
    await f.contribute(c.id, f.alice, 2n * UNIT);
    const state = await f.collect.getCollection(c.id);
    const a = await f.collect.getContribution(c.id, f.alice.address);
    const b = await f.collect.getContribution(c.id, f.bob.address);
    expect(await f.decrypt(a.amount, f.alice)).to.equal(10n * UNIT);
    expect(await f.decrypt(b.amount, f.bob)).to.equal(15n * UNIT);
    expect(await f.decrypt(state.target, f.beneficiary)).to.equal(20n * UNIT);
    await rejects(f.decrypt(a.amount, f.bob));
    await rejects(f.decrypt(b.amount, f.beneficiary));
    await rejects(f.decrypt(state.total, f.beneficiary));
    await rejects(f.decrypt(state.target, f.alice));
    await rejects(f.collect.close(c.id));
    expect(await f.resolve(c)).to.equal(true);
    expect(await f.decrypt((await f.collect.getCollection(c.id)).total, f.beneficiary)).to.equal(25n * UNIT);
    await rejects(f.decrypt((await f.collect.getCollection(c.id)).total, f.alice));
    await rejects(f.collect.connect(f.alice).refund(c.id));
    await rejects(f.collect.connect(f.outsider).withdraw(c.id));
    await (await f.collect.withdraw(c.id)).wait();
    await rejects(f.collect.withdraw(c.id));
    expect(await f.verifyPayout(c.id)).to.equal(true);
    expect(await f.balance(f.beneficiary)).to.equal(25n * UNIT);
    await rejects(f.collect.withdraw(c.id));
  });

  it("refunds only each contributor's credited amount when the target is missed", async function () {
    const f = await fixture(), c = await f.create(50n * UNIT);
    await f.contribute(c.id, f.alice, 7n * UNIT);
    await f.contribute(c.id, f.bob, 12n * UNIT);
    expect(await f.resolve(c)).to.equal(false);
    await rejects(f.collect.withdraw(c.id));
    await rejects(f.collect.connect(f.outsider).refund(c.id));
    await (await f.collect.connect(f.bob).refund(c.id)).wait();
    expect(await f.verifyRefund(c.id, f.bob)).to.equal(true);
    await (await f.collect.connect(f.alice).refund(c.id)).wait();
    expect(await f.verifyRefund(c.id, f.alice)).to.equal(true);
    expect(await f.balance(f.alice)).to.equal(100n * UNIT);
    expect(await f.balance(f.bob)).to.equal(100n * UNIT);
    await rejects(f.collect.connect(f.alice).refund(c.id));
    await rejects(f.decrypt((await f.collect.getCollection(c.id)).total, f.beneficiary));
  });

  it("credits actual partial transfers and retries only unpaid payout or refund", async function () {
    const f = await fixture(), c = await f.create(5n * UNIT);
    await (await f.token.setLimit(true, 5n * UNIT)).wait();
    await f.contribute(c.id, f.alice, 10n * UNIT);
    expect(await f.decrypt((await f.collect.getContribution(c.id, f.alice.address)).amount, f.alice)).to.equal(5n * UNIT);
    expect(await f.resolve(c)).to.equal(true);
    await (await f.token.setLimit(true, 2n * UNIT)).wait();
    await (await f.collect.withdraw(c.id)).wait();
    expect(await f.verifyPayout(c.id)).to.equal(false);
    await (await f.token.setLimit(false, 0)).wait();
    await (await f.collect.withdraw(c.id)).wait();
    expect(await f.verifyPayout(c.id)).to.equal(true);
    expect(await f.balance(f.beneficiary)).to.equal(5n * UNIT);

    const d = await f.create(20n * UNIT);
    await f.contribute(d.id, f.bob, 10n * UNIT);
    expect(await f.resolve(d)).to.equal(false);
    await (await f.token.setLimit(true, 3n * UNIT)).wait();
    await (await f.collect.connect(f.bob).refund(d.id)).wait();
    expect(await f.verifyRefund(d.id, f.bob)).to.equal(false);
    await (await f.token.setLimit(false, 0)).wait();
    await (await f.collect.connect(f.bob).refund(d.id)).wait();
    expect(await f.verifyRefund(d.id, f.bob)).to.equal(true);
    expect(await f.balance(f.bob)).to.equal(100n * UNIT);
  });

  it("rejects forged or cross-collection proofs and late contributions", async function () {
    const f = await fixture(), c = await f.create(UNIT), d = await f.create(50n * UNIT);
    await f.contribute(c.id, f.alice, UNIT);
    await advance(d.deadline);
    await rejects(f.contribute(c.id, f.bob, UNIT));
    await (await f.collect.close(c.id)).wait();
    await (await f.collect.close(d.id)).wait();
    const a = await proofFor((await f.collect.getCollection(c.id)).check);
    const b = await proofFor((await f.collect.getCollection(d.id)).check);
    await rejects(f.collect.finalize(c.id, !a[0], a[1]));
    await rejects(f.collect.finalize(c.id, ...b));
    await (await f.collect.finalize(c.id, ...a)).wait();
    await rejects(f.collect.finalize(c.id, ...a));
    await (await f.collect.finalize(d.id, ...b)).wait();
  });

  it("allows refunds after an unresolved verification window without late settlement", async function () {
    const f = await fixture(), c = await f.create(UNIT);
    await f.contribute(c.id, f.alice, UNIT);
    await rejects(f.collect.expireUnresolved(c.id));
    await advance(c.deadline);
    await (await f.collect.close(c.id)).wait();
    const proof = await proofFor((await f.collect.getCollection(c.id)).check);
    await advance(c.deadline + 7 * 86400);
    await rejects(f.collect.finalize(c.id, ...proof));
    await (await f.collect.connect(f.outsider).expireUnresolved(c.id)).wait();
    await (await f.collect.connect(f.alice).refund(c.id)).wait();
    expect(await f.verifyRefund(c.id, f.alice)).to.equal(true);
    expect(await f.balance(f.alice)).to.equal(100n * UNIT);
  });

  it("rejects zero and oversized inputs by crediting no funds, and fails an invalid target", async function () {
    const f = await fixture(), c = await f.create(0n);
    await f.contribute(c.id, f.alice, 0n);
    await f.contribute(c.id, f.bob, 1_000_001n * UNIT);
    expect(await f.decrypt((await f.collect.getContribution(c.id, f.alice.address)).amount, f.alice)).to.equal(0n);
    expect(await f.balance(f.bob)).to.equal(100n * UNIT);
    expect(await f.resolve(c)).to.equal(false);
  });

  it("keeps two collections' funds and settlement independent", async function () {
    const f = await fixture(), a = await f.create(UNIT), b = await f.create(20n * UNIT);
    await f.contribute(a.id, f.alice, 3n * UNIT);
    await f.contribute(b.id, f.alice, 5n * UNIT);
    expect(await f.resolve(a)).to.equal(true);
    // resolve the second at a strictly later timestamp.
    await (await f.collect.close(b.id)).wait();
    const proof = await proofFor((await f.collect.getCollection(b.id)).check);
    await (await f.collect.finalize(b.id, ...proof)).wait();
    await (await f.collect.withdraw(a.id)).wait();
    await f.verifyPayout(a.id);
    await (await f.collect.connect(f.alice).refund(b.id)).wait();
    await f.verifyRefund(b.id, f.alice);
    expect(await f.balance(f.beneficiary)).to.equal(3n * UNIT);
    expect(await f.balance(f.alice)).to.equal(97n * UNIT);
  });
});
