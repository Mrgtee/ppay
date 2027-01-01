import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import {
  createPublicClient,
  createWalletClient,
  http,
  parseAbi,
  toHex,
} from "viem";
import { bscTestnet } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet as fheChain } from "@zama-fhe/sdk/chains";

const config = JSON.parse(
  await readFile(
    new URL("../packages/config/collect-bsc-testnet.json", import.meta.url),
  ),
);
const { abi } = JSON.parse(
  await readFile(
    new URL(
      "../packages/contracts/artifacts/contracts/PpayCollect.sol/PpayCollect.json",
      import.meta.url,
    ),
  ),
);
const rpc = process.env.BSC_TESTNET_RPC || fheChain.network;
const client = createPublicClient({ chain: bscTestnet, transport: http(rpc) });
if ((await client.getChainId()) !== 97 || config.chainId !== 97)
  throw Error("BSC testnet only");
if (
  !process.env.PPAY_DEPLOYER_PRIVATE_KEY ||
  !process.env.PPAY_TEST_WALLETS_FILE
)
  throw Error("Dedicated test wallets required");
const payer = privateKeyToAccount(process.env.PPAY_DEPLOYER_PRIVATE_KEY);
const { recipientKeys } = JSON.parse(
  await readFile(process.env.PPAY_TEST_WALLETS_FILE),
);
const [alice, bob] = recipientKeys.map(privateKeyToAccount);
const accounts = [payer, alice, bob];
const contract = config.address;
const token = config.token;
if (token.toLowerCase() !== "0xbd875fbc6048461f703691793049da082cef9e78")
  throw Error("Mock token only");
const wallets = accounts.map((account) =>
  createWalletClient({ account, chain: bscTestnet, transport: http(rpc) }),
);
const sdks = wallets.map(
  (walletClient) =>
    new ZamaSDK(
      createConfig({
        chains: [{ ...fheChain, network: rpc }],
        publicClient: client,
        walletClient,
        relayers: { 97: node() },
      }),
    ),
);
const output = new URL(
  "../packages/config/collect-rehearsal-testnet.json",
  import.meta.url,
);
const evidence = {
  chainId: 97,
  contract,
  collections: {},
  transactions: [],
  checks: {},
};
await writeFile(output, JSON.stringify(evidence, null, 2) + "\n", {
  flag: "wx",
});
const save = () => writeFile(output, JSON.stringify(evidence, null, 2) + "\n");
async function record(label, hash) {
  const receipt = await client.waitForTransactionReceipt({
    hash,
    timeout: 120000,
  });
  if (receipt.status !== "success") throw Error(label + " reverted");
  evidence.transactions.push({
    label,
    hash,
    block: Number(receipt.blockNumber),
  });
  await save();
  console.log(label, hash);
}
const read = (functionName, args) =>
  client.readContract({ address: contract, abi, functionName, args });
async function send(i, label, functionName, args) {
  const simulation = await client.simulateContract({
    address: contract,
    abi,
    account: accounts[i],
    functionName,
    args,
  });
  await record(label, await wallets[i].writeContract(simulation.request));
}
async function encrypt(i, amount) {
  const result = await sdks[i].encrypt({
    values: [{ value: amount, type: "euint64" }],
    contractAddress: contract,
    userAddress: accounts[i].address,
  });
  return [result.encryptedValues[0], result.inputProof];
}
async function reveal(i, handle, address = contract) {
  if (/^0x0{64}$/.test(handle)) return 0n;
  return (
    await sdks[i].decryption.decryptValues([
      { encryptedValue: handle, contractAddress: address },
    ])
  )[handle];
}
async function denied(i, handle) {
  try {
    await reveal(i, handle);
  } catch (error) {
    if (error.name === "NotEntitledError") return;
    throw error;
  }
  throw Error("Unauthorized decryption succeeded");
}
async function verify(i, handle, expected) {
  const result = await sdks[i].decryption.decryptPublicValues([handle]);
  if (result.clearValues[handle] !== expected)
    throw Error("Unexpected public proof");
  return [expected, result.decryptionProof];
}
const equal = (actual, expected, message) => {
  if (actual !== expected) throw Error(message);
};
const tokenAbi = parseAbi([
  "function confidentialBalanceOf(address) view returns(bytes32)",
  "function setOperator(address,uint48)",
]);
const mock = "0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc";
const mintAbi = parseAbi(["function mint(address,uint256)"]);
async function balance(i) {
  return reveal(
    i,
    await client.readContract({
      address: token,
      abi: tokenAbi,
      functionName: "confidentialBalanceOf",
      args: [accounts[i].address],
    }),
    token,
  );
}
try {
  for (const i of [1, 2]) {
    if (
      (await client.getBalance({ address: accounts[i].address })) <
      1_500_000_000_000_000n
    )
      await record(
        "Top up test gas " + i,
        await wallets[0].sendTransaction({
          to: accounts[i].address,
          value: 2_000_000_000_000_000n,
        }),
      );
    if ((await balance(i)) < 1_000_000n) {
      await record(
        "Mint mock USDC " + i,
        await wallets[i].writeContract({
          address: mock,
          abi: mintAbi,
          functionName: "mint",
          args: [accounts[i].address, 2_000_000n],
        }),
      );
      const shield = await sdks[i].createWrappedToken(token).shield(2_000_000n);
      await record(
        "Shield mock USDC " + i,
        shield.hash ||
          shield.transactionHash ||
          shield.receipt?.transactionHash,
      );
    }
    await record(
      "Collection operator " + i,
      await wallets[i].writeContract({
        address: token,
        abi: tokenAbi,
        functionName: "setOperator",
        args: [contract, Number((await client.getBlock()).timestamp) + 1800],
      }),
    );
  }
  const before = await Promise.all([balance(0), balance(1), balance(2)]);
  const deadline = (await client.getBlock()).timestamp + 240n;
  async function create(label, target) {
    const salt = toHex(randomBytes(32));
    const id = await read("collectionIdFor", [payer.address, salt]);
    await send(0, "Create " + label, "createCollection", [
      salt,
      deadline,
      ...(await encrypt(0, target)),
    ]);
    evidence.collections[label] = { id, deadline: Number(deadline) };
    await save();
    return id;
  }
  const success = await create("successful", 600_000n);
  const failure = await create("unsuccessful", 2_000_000n);
  for (const [id, label, a, b] of [
    [success, "successful", 200_000n, 500_000n],
    [failure, "unsuccessful", 100_000n, 200_000n],
  ]) {
    await send(1, label + " contributor A", "contribute", [
      id,
      ...(await encrypt(1, a)),
    ]);
    await send(2, label + " contributor B", "contribute", [
      id,
      ...(await encrypt(2, b)),
    ]);
    const p = await read("getContribution", [id, alice.address]);
    const q = await read("getContribution", [id, bob.address]);
    equal(await reveal(1, p[1]), a, "Alice credit mismatch");
    equal(await reveal(2, q[1]), b, "Bob credit mismatch");
    await denied(2, p[1]);
    await denied(0, q[1]);
    await denied(0, (await read("getCollection", [id]))[4]);
  }
  evidence.checks.contributorIsolation = true;
  evidence.checks.beneficiaryCannotRevealBeforeResolution = true;
  await save();
  console.log("Waiting for the fixed deadline", Number(deadline));
  while ((await client.getBlock()).timestamp < deadline)
    await new Promise((r) => setTimeout(r, 5000));
  for (const [id, label, expected] of [
    [success, "successful", true],
    [failure, "unsuccessful", false],
  ]) {
    await send(2, "Close " + label, "close", [id]);
    const state = await read("getCollection", [id]);
    await send(1, "Verify " + label, "finalize", [
      id,
      ...(await verify(1, state[6], expected)),
    ]);
  }
  equal(
    await reveal(0, (await read("getCollection", [success]))[4]),
    700_000n,
    "Beneficiary aggregate mismatch",
  );
  await denied(1, (await read("getCollection", [success]))[4]);
  await denied(0, (await read("getCollection", [failure]))[4]);
  await send(0, "Withdraw successful pool", "withdraw", [success]);
  const payout = await read("getCollection", [success]);
  await send(1, "Verify aggregate payout", "finalizePayout", [
    success,
    payout[7],
    ...(await verify(1, payout[6], true)),
  ]);
  for (const i of [1, 2]) {
    await send(i, "Refund contributor " + i, "refund", [failure]);
    const p = await read("getContribution", [failure, accounts[i].address]);
    await send(0, "Verify refund " + i, "finalizeRefund", [
      failure,
      accounts[i].address,
      p[5],
      ...(await verify(0, p[4], true)),
    ]);
  }
  equal(
    await balance(0),
    before[0] + 700_000n,
    "Beneficiary final balance mismatch",
  );
  equal(await balance(1), before[1] - 200_000n, "Alice final balance mismatch");
  equal(await balance(2), before[2] - 500_000n, "Bob final balance mismatch");
  evidence.checks.successfulAggregate = true;
  evidence.checks.failedIndividualRefunds = true;
  evidence.checks.finalBalances = true;
  await save();
  console.log("Real testnet collection rehearsal complete");
} finally {
  for (const sdk of sdks) sdk.terminate();
}
