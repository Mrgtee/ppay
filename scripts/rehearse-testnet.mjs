import { readFile, writeFile, mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  createPublicClient,
  createWalletClient,
  http,
  parseAbi,
  formatEther,
  encodeAbiParameters,
  keccak256,
  toHex,
} from "viem";
import { bscTestnet } from "viem/chains";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet as fheChain } from "@zama-fhe/sdk/chains";
import { randomBytes } from "node:crypto";

const manifest = JSON.parse(
  await readFile(
    new URL("../packages/config/bsc-testnet.json", import.meta.url),
  ),
);
const artifact = JSON.parse(
  await readFile(
    new URL(
      "../packages/contracts/artifacts/contracts/PpayEscrow.sol/PpayEscrow.json",
      import.meta.url,
    ),
  ),
);
const escrow = manifest.address,
  token = manifest.token;
const rpc = process.env.BSC_TESTNET_RPC || fheChain.network;
const client = createPublicClient({ chain: bscTestnet, transport: http(rpc) });
if ((await client.getChainId()) !== 97 || manifest.chainId !== 97)
  throw Error("Testnet only.");
const key = process.env.PPAY_DEPLOYER_PRIVATE_KEY;
if (!key) throw Error("Dedicated testnet key missing.");
const payer = privateKeyToAccount(key);
const funds = await client.getBalance({ address: payer.address });
if (funds < 10000000000000000n)
  throw Error("Need at least 0.01 tBNB in the dedicated test wallet.");
const privateDir = join(homedir(), ".ppay-private");
await mkdir(privateDir, { recursive: true, mode: 0o700 });
const path = join(privateDir, "rehearsal.json");
const recipientKeys = [generatePrivateKey(), generatePrivateKey()];
const linkKeys = [
  generatePrivateKey(),
  generatePrivateKey(),
  generatePrivateKey(),
];
await writeFile(
  path,
  JSON.stringify({ recipientKeys, linkKeys, escrow }, null, 2),
  { flag: "wx", mode: 0o600 },
);
const recipients = recipientKeys.map(privateKeyToAccount),
  links = linkKeys.map(privateKeyToAccount);
const wc = (account) =>
  createWalletClient({ account, chain: bscTestnet, transport: http(rpc) });
const payerWallet = wc(payer);
const sdks = [];
function sdk(account) {
  const x = new ZamaSDK(
    createConfig({
      chains: [{ ...fheChain, network: rpc }],
      publicClient: client,
      walletClient: wc(account),
      relayers: { 97: node() },
    }),
  );
  sdks.push(x);
  return x;
}
const payerSdk = sdk(payer);
const evidence = {
  chainId: 97,
  escrow,
  token,
  payer: payer.address,
  transactions: [],
  checks: {},
  payments: [],
};
const privateLog = join(privateDir, "rehearsal-evidence.json");
async function record(label, hash) {
  const r = await client.waitForTransactionReceipt({
    hash,
    confirmations: 1,
    timeout: 120000,
  });
  if (r.status !== "success") throw Error(label + " reverted: " + hash);
  evidence.transactions.push({
    label,
    hash,
    block: Number(r.blockNumber),
    gas: r.gasUsed.toString(),
  });
  await writeFile(privateLog, JSON.stringify(evidence, null, 2), {
    mode: 0o600,
  });
  console.log(label, hash, "gas", String(r.gasUsed));
  return r;
}
async function write(label, account, fn, args) {
  const wallet = wc(account);
  const sim = await client.simulateContract({
    account,
    address: escrow,
    abi: artifact.abi,
    functionName: fn,
    args,
  });
  const hash = await wallet.writeContract(sim.request);
  return record(label, hash);
}
const read = (name, args) =>
  client.readContract({
    address: escrow,
    abi: artifact.abi,
    functionName: name,
    args,
  });
const publicCheck = async (handle) =>
  payerSdk.decryption.decryptPublicValues([handle]);
const mock = "0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc";
const mockAbi = parseAbi([
  "function mint(address,uint256)",
  "function balanceOf(address) view returns (uint256)",
]);
const tokenAbi = parseAbi([
  "function setOperator(address,uint48)",
  "function isOperator(address,address) view returns (bool)",
  "function confidentialBalanceOf(address) view returns (bytes32)",
]);
try {
  for (const account of recipients)
    await record(
      "Fund recipient test gas",
      await payerWallet.sendTransaction({
        to: account.address,
        value: 2000000000000000n,
      }),
    );
  const balance = await client.readContract({
    address: mock,
    abi: mockAbi,
    functionName: "balanceOf",
    args: [payer.address],
  });
  if (balance < 20000000n) {
    const mint = await client.simulateContract({
      account: payer,
      address: mock,
      abi: mockAbi,
      functionName: "mint",
      args: [payer.address, 20000000n],
    });
    await record(
      "Mint mock USDC",
      await payerWallet.writeContract(mint.request),
    );
  }
  const wrapped = payerSdk.createWrappedToken(token);
  const shielded = await wrapped.shield(20000000n);
  const shieldHash =
    shielded.hash ||
    shielded.transactionHash ||
    shielded.receipt?.transactionHash;
  if (!shieldHash)
    throw Error("Shield result did not contain a transaction hash.");
  await record("Shield 20 mock USDC", shieldHash);
  await record(
    "Approve escrow operator",
    await payerWallet.writeContract({
      address: token,
      abi: tokenAbi,
      functionName: "setOperator",
      args: [escrow, Math.floor(Date.now() / 1000) + 1800],
    }),
  );
  const amounts = [1200000n, 2500000n, 3700000n];
  const salt = toHex(randomBytes(32));
  const batch = keccak256(
    encodeAbiParameters(
      [{ type: "address" }, { type: "bytes32" }],
      [payer.address, salt],
    ),
  );
  const expiry = BigInt((await client.getBlock()).timestamp) + 180n;
  const encrypted = await payerSdk.encrypt({
    values: amounts.map((value) => ({ value, type: "euint64" })),
    contractAddress: escrow,
    userAddress: payer.address,
  });
  await write("Fund three-payment batch", payer, "createBatch", [
    salt,
    links.map((a) => a.address),
    expiry,
    encrypted.encryptedValues,
    encrypted.inputProof,
  ]);
  const b = await read("getBatch", [batch]);
  const funding = await publicCheck(b[5]);
  if (funding.clearValues[b[5]] !== true) throw Error("Funding check false.");
  await write("Verify batch funding", payer, "finalizeFunding", [
    batch,
    true,
    funding.decryptionProof,
  ]);
  if ((await read("getBatch", [batch]))[3] !== 2)
    throw Error("Batch not funded.");
  evidence.batch = batch;
  evidence.checks.funding = true;
  const ids = amounts.map((_, i) =>
    keccak256(
      encodeAbiParameters(
        [{ type: "bytes32" }, { type: "uint256" }],
        [batch, BigInt(i)],
      ),
    ),
  );
  evidence.payments = ids.map((id, i) => ({
    id,
    syntheticAmount: amounts[i].toString(),
    authority: links[i].address,
  }));
  await writeFile(privateLog, JSON.stringify(evidence, null, 2), {
    mode: 0o600,
  });
  const states = await Promise.all(ids.map((id) => read("getPayment", [id])));
  const view = sdk(links[0]);
  const decrypted = await view.decryption.decryptValues([
    { encryptedValue: states[0][4], contractAddress: escrow },
  ]);
  if (decrypted[states[0][4]] !== amounts[0])
    throw Error("Incorrect decrypted allocation.");
  evidence.checks.authorized = true;
  try {
    await view.decryption.decryptValues([
      { encryptedValue: states[1][4], contractAddress: escrow },
    ]);
    throw Error("Unexpected permission granted");
  } catch (error) {
    if (error.name !== "NotEntitledError") throw error;
    evidence.checks.crossRecipientDenied = true;
    console.log("Cross-recipient denied", error.name);
  }
  const types = {
    Claim: [
      { name: "paymentId", type: "bytes32" },
      { name: "recipient", type: "address" },
      { name: "nonce", type: "uint256" },
      { name: "deadline", type: "uint64" },
    ],
  };
  for (const i of [1, 0]) {
    const recipient = recipients[i],
      id = ids[i];
    const signature = await links[i].signTypedData({
      domain: {
        name: "Ppay",
        version: "1",
        chainId: 97,
        verifyingContract: escrow,
      },
      types,
      primaryType: "Claim",
      message: {
        paymentId: id,
        recipient: recipient.address,
        nonce: 0n,
        deadline: expiry,
      },
    });
    await write("Claim payment " + i, recipient, "claim", [
      id,
      recipient.address,
      expiry,
      signature,
    ]);
    const p = await read("getPayment", [id]);
    const result = await publicCheck(p[7]);
    if (result.clearValues[p[7]] !== true) throw Error("Claim incomplete.");
    await write("Verify claim " + i, recipient, "finalizePayment", [
      id,
      p[8],
      true,
      result.decryptionProof,
    ]);
    const after = await read("getPayment", [id]);
    if (after[3] !== 4) throw Error("Claim not final.");
    const sdkRecipient = sdk(recipient);
    const value = await sdkRecipient.decryption.decryptValues([
      { encryptedValue: after[6], contractAddress: escrow },
    ]);
    if (value[after[6]] !== amounts[i]) throw Error("Wrong recipient payout.");
    let rejected = false;
    try {
      await client.simulateContract({
        address: escrow,
        account: recipient,
        abi: artifact.abi,
        functionName: "claim",
        args: [id, recipient.address, expiry, signature],
      });
    } catch {
      rejected = true;
    }
    if (!rejected) throw Error("Repeat claim unexpectedly accepted");
    evidence.payments[i].claimed = true;
    evidence.payments[i].recipient = recipient.address;
    evidence.payments[i].repeatRejected = true;
  }
  while ((await client.getBlock()).timestamp < expiry)
    await new Promise((resolve) => setTimeout(resolve, 5000));
  await write("Recover expired payment", payer, "recover", [ids[2]]);
  const recovery = await read("getPayment", [ids[2]]);
  const result = await publicCheck(recovery[7]);
  if (result.clearValues[recovery[7]] !== true)
    throw Error("Recovery incomplete.");
  await write("Verify expired recovery", payer, "finalizePayment", [
    ids[2],
    recovery[8],
    true,
    result.decryptionProof,
  ]);
  if ((await read("getPayment", [ids[2]]))[3] !== 7)
    throw Error("Recovery not finalized");
  evidence.payments[2].recovered = true;
  evidence.checks.allPassed = true;
  await writeFile(
    new URL("../packages/config/rehearsal-testnet.json", import.meta.url),
    JSON.stringify(evidence, null, 2) + "\n",
    { flag: "wx" },
  );
  console.log(
    "Rehearsal passed: two independent claims, rejected cross-decryption and repeat claim, one expiry recovery.",
  );
} finally {
  for (const value of sdks) value.terminate();
}
process.exit(0);
