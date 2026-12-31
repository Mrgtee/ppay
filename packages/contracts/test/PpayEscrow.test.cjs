const { expect } = require('chai');
const { ethers, fhevm, network } = require('hardhat');
const { FhevmType } = require('@fhevm/hardhat-plugin');

const UNIT = 1_000_000n;
const PAID = 4n, RECOVERED = 7n;
const types = {Claim: [
  {name:'paymentId',type:'bytes32'}, {name:'recipient',type:'address'},
  {name:'nonce',type:'uint256'}, {name:'deadline',type:'uint64'},
]};
async function signerRejects(promise) {
  let rejected = false;
  try { await promise; } catch { rejected = true; }
  expect(rejected).to.equal(true);
}
async function proofFor(check) {
  const proof = await fhevm.publicDecrypt([check]);
  return {result:proof.clearValues[check],proof:proof.decryptionProof};
}
async function fixture() {
  const [payer, alice, bob, outsider] = await ethers.getSigners();
  const token = await ethers.deployContract('TestConfidentialToken');
  const escrow = await ethers.deployContract('PpayEscrow',[await token.getAddress()]);
  await escrow.waitForDeployment();
  const address = await escrow.getAddress();
  const asset = await token.getAddress();
  const block = await ethers.provider.getBlock('latest');
  await (await token.mint(payer.address,100n*UNIT)).wait();
  await (await token.setOperator(address,block.timestamp+3600)).wait();
  async function fund(amounts, options={}) {
    const links = options.links || amounts.map(()=>ethers.Wallet.createRandom());
    const expiry = options.expiry || (await ethers.provider.getBlock('latest')).timestamp + 300;
    const salt = options.salt || ethers.hexlify(ethers.randomBytes(32));
    const input=fhevm.createEncryptedInput(address,payer.address);
    for (const amount of amounts) input.add64(amount);
    const enc=await input.encrypt();
    const batchId=await escrow.batchIdFor(payer.address,salt);
    await (await escrow.createBatch(salt,links.map(x=>x.address),expiry,enc.handles,enc.inputProof)).wait();
    const batch=await escrow.getBatch(batchId);
    const {result,proof}=await proofFor(batch.check);
    await (await escrow.connect(outsider).finalizeFunding(batchId,result,proof)).wait();
    const ids=await Promise.all(amounts.map((_,i)=>escrow.paymentIdFor(batchId,i)));
    return {batchId,ids,links,expiry,result,salt};
  }
  async function claim(id,link,recipient,expiry) {
    const signature=await link.signTypedData({name:'Ppay',version:'1',chainId:31337,verifyingContract:address},types,
      {paymentId:id,recipient:recipient.address,nonce:0n,deadline:expiry});
    await (await escrow.connect(recipient).claim(id,recipient.address,expiry,signature)).wait();
  }
  async function finalize(id) {
    const p=await escrow.getPayment(id);
    const {result,proof}=await proofFor(p.check);
    await (await escrow.connect(outsider).finalizePayment(id,p.attempt,result,proof)).wait();
    return result;
  }
  async function readBalance(signer) {
    const handle=await token.confidentialBalanceOf(signer.address);
    if (handle===ethers.ZeroHash) return 0n;
    return fhevm.userDecryptEuint(FhevmType.euint64,handle,asset,signer);
  }
  const decrypt=(handle,signer)=>fhevm.userDecryptEuint(FhevmType.euint64,handle,address,signer);
  return {payer,alice,bob,outsider,token,escrow,address,fund,claim,finalize,readBalance,decrypt};
}
describe('PpayEscrow', function () {
  it('funds three unequal payments, isolates viewers and settles out of order', async function () {
    const f=await fixture();
    const batch=await f.fund([12n*UNIT,7n*UNIT,4n*UNIT]);
    expect(batch.result).to.equal(true);
    expect((await f.escrow.getBatch(batch.batchId)).status).to.equal(2n);
    expect(await f.readBalance(f.payer)).to.equal(77n*UNIT);
    const p0=await f.escrow.getPayment(batch.ids[0]),p1=await f.escrow.getPayment(batch.ids[1]);
    expect(await f.decrypt(p0.amount,batch.links[0])).to.equal(12n*UNIT);
    await signerRejects(f.decrypt(p1.amount,batch.links[0]));
    await signerRejects(f.decrypt(p0.amount,f.outsider));
    await f.claim(batch.ids[2],batch.links[2],f.alice,batch.expiry);
    await f.finalize(batch.ids[2]);
    await f.claim(batch.ids[0],batch.links[0],f.bob,batch.expiry);
    await f.finalize(batch.ids[0]);
    expect(await f.readBalance(f.alice)).to.equal(4n*UNIT);
    expect(await f.readBalance(f.bob)).to.equal(12n*UNIT);
    expect((await f.escrow.getPayment(batch.ids[2])).status).to.equal(PAID);
    expect((await f.escrow.getPayment(batch.ids[1])).status).to.equal(1n);
    await signerRejects(f.claim(batch.ids[2],batch.links[2],f.alice,batch.expiry));
  });
  it('rejects a forged claim and locks destination during proof verification', async function () {
    const f=await fixture(), b=await f.fund([3n*UNIT]);
    await signerRejects(f.claim(b.ids[0],ethers.Wallet.createRandom(),f.alice,b.expiry));
    await f.claim(b.ids[0],b.links[0],f.alice,b.expiry);
    await signerRejects(f.claim(b.ids[0],b.links[0],f.bob,b.expiry));
    const p=await f.escrow.getPayment(b.ids[0]), signed=await proofFor(p.check);
    await signerRejects(f.escrow.finalizePayment(b.ids[0],p.attempt+1n,signed.result,signed.proof));
    await signerRejects(f.escrow.finalizePayment(b.ids[0],p.attempt,!signed.result,signed.proof));
    await f.finalize(b.ids[0]);
    await signerRejects(f.escrow.finalizePayment(b.ids[0],p.attempt,signed.result,signed.proof));
  });
  it('keeps insufficient and zero funding unclaimable', async function () {
    const f=await fixture(), b=await f.fund([120n*UNIT]);
    expect(b.result).to.equal(false);
    expect(await f.readBalance(f.payer)).to.equal(100n*UNIT);
    await signerRejects(f.claim(b.ids[0],b.links[0],f.alice,b.expiry));
    await signerRejects(f.escrow.connect(f.outsider).refundFailedBatch(b.batchId));
    const z=await f.fund([0n,2n*UNIT]);
    expect(z.result).to.equal(false);
    expect(await f.readBalance(f.payer)).to.equal(100n*UNIT);
  });
  it('refunds the actual received amount when funding transfers only part', async function () {
    const f=await fixture();
    await (await f.token.setLimit(true,4n*UNIT)).wait();
    const b=await f.fund([10n*UNIT]);
    expect(b.result).to.equal(false);
    expect(await f.readBalance(f.payer)).to.equal(96n*UNIT);
    await (await f.token.setLimit(false,0)).wait();
    await (await f.escrow.refundFailedBatch(b.batchId)).wait();
    const state=await f.escrow.getBatch(b.batchId), signed=await proofFor(state.check);
    expect(signed.result).to.equal(true);
    await (await f.escrow.finalizeFailedRefund(b.batchId,state.attempt,signed.result,signed.proof)).wait();
    expect(await f.readBalance(f.payer)).to.equal(100n*UNIT);
    await signerRejects(f.escrow.refundFailedBatch(b.batchId));
  });
  it('retries only the unpaid remainder after a partial claim', async function () {
    const f=await fixture(), b=await f.fund([9n*UNIT]);
    await (await f.token.setLimit(true,3n*UNIT)).wait();
    await f.claim(b.ids[0],b.links[0],f.alice,b.expiry);
    expect(await f.finalize(b.ids[0])).to.equal(false);
    expect(await f.readBalance(f.alice)).to.equal(3n*UNIT);
    await signerRejects(f.escrow.connect(f.bob).retryPayment(b.ids[0]));
    await (await f.token.setLimit(false,0)).wait();
    await (await f.escrow.connect(f.alice).retryPayment(b.ids[0])).wait();
    expect(await f.finalize(b.ids[0])).to.equal(true);
    expect(await f.readBalance(f.alice)).to.equal(9n*UNIT);
    await signerRejects(f.escrow.connect(f.alice).retryPayment(b.ids[0]));
  });
  it('returns an expired unclaimed allocation to its payer only', async function () {
    const f=await fixture(), b=await f.fund([5n*UNIT,4n*UNIT]);
    await signerRejects(f.escrow.recover(b.ids[0]));
    await f.claim(b.ids[1],b.links[1],f.alice,b.expiry);
    await f.finalize(b.ids[1]);
    await network.provider.send('evm_setNextBlockTimestamp',[b.expiry]);
    await network.provider.send('evm_mine');
    await signerRejects(f.claim(b.ids[0],b.links[0],f.bob,b.expiry));
    await signerRejects(f.escrow.connect(f.bob).recover(b.ids[0]));
    await (await f.escrow.recover(b.ids[0])).wait();
    await f.finalize(b.ids[0]);
    expect((await f.escrow.getPayment(b.ids[0])).status).to.equal(RECOVERED);
    expect(await f.readBalance(f.payer)).to.equal(96n*UNIT);
    expect(await f.readBalance(f.alice)).to.equal(4n*UNIT);
    await signerRejects(f.escrow.recover(b.ids[0]));
  });
  it('rejects duplicate authorities and duplicate payer salts',async function(){
    const f=await fixture(), link=ethers.Wallet.createRandom();
    await signerRejects(f.fund([UNIT,UNIT],{links:[link,link]}));
    const b=await f.fund([UNIT]);
    await signerRejects(f.fund([UNIT],{salt:b.salt}));
  });
});
