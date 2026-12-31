const { expect } = require('chai');
const { ethers, fhevm } = require('hardhat');
const { FhevmType } = require('@fhevm/hardhat-plugin');

describe('FheProbe — local FHE integration', function () {
  it('permits the sender and link authority, denies an outsider and verifies the public bool', async function () {
    const [payer, viewer, outsider] = await ethers.getSigners();
    const probe = await ethers.deployContract('FheProbe');
    await probe.waitForDeployment();
    const addr = await probe.getAddress();
    const encoded = await fhevm.createEncryptedInput(addr, payer.address).add64(2500000n).encrypt();
    await (await probe.submit(encoded.handles[0], encoded.inputProof, viewer.address)).wait();
    const [amount, check] = await probe.read(payer.address);
    expect(await fhevm.userDecryptEuint(FhevmType.euint64, amount, addr, payer)).to.equal(2500000n);
    expect(await fhevm.userDecryptEuint(FhevmType.euint64, amount, addr, viewer)).to.equal(2500000n);
    let denied = false;
    try { await fhevm.userDecryptEuint(FhevmType.euint64, amount, addr, outsider); }
    catch { denied = true; }
    expect(denied).to.equal(true);
    const result = await fhevm.publicDecrypt([check]);
    expect(result.clearValues[check]).to.equal(true);
    let badProof = false;
    try { await probe.finalize(payer.address, false, result.decryptionProof); }
    catch { badProof = true; }
    expect(badProof).to.equal(true);
    await (await probe.connect(outsider).finalize(payer.address, true, result.decryptionProof)).wait();
    expect((await probe.read(payer.address))[2]).to.equal(true);
    expect((await probe.read(payer.address))[3]).to.equal(true);
  });
});
