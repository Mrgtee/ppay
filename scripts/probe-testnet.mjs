import { readFile } from "node:fs/promises";
import { ContractFactory, Wallet, JsonRpcProvider, formatEther } from "ethers";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet as fheChain } from "@zama-fhe/sdk/chains";
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

const rpc = process.env.BSC_TESTNET_RPC || fheChain.network;
const key = process.env.PPAY_DEPLOYER_PRIVATE_KEY;
if (!key)
  throw Error("Set PPAY_DEPLOYER_PRIVATE_KEY to a dedicated testnet key.");
const provider = new JsonRpcProvider(rpc);
if ((await provider.getNetwork()).chainId !== 97n)
  throw Error("Only BSC testnet is supported.");
const wallet = new Wallet(key, provider);
const balance = await provider.getBalance(wallet.address);
console.log("Deployer", wallet.address, "tBNB", formatEther(balance));
if (balance < 1000000000000000n)
  throw Error("Fund this testnet wallet with tBNB before deploying.");
const client = createPublicClient({ chain: bscTestnet, transport: http(rpc) });
const sdkFor = (account) =>
  new ZamaSDK(
    createConfig({
      chains: [{ ...fheChain, network: rpc }],
      publicClient: client,
      walletClient: createWalletClient({
        account,
        chain: bscTestnet,
        transport: http(rpc),
      }),
      relayers: { 97: node() },
    }),
  );
const account = privateKeyToAccount(key);
const viewer = privateKeyToAccount(Wallet.createRandom().privateKey);
const outsider = privateKeyToAccount(Wallet.createRandom().privateKey);
const sdk = sdkFor(account),
  viewSdk = sdkFor(viewer),
  otherSdk = sdkFor(outsider);
try {
  const artifact = JSON.parse(
    await readFile(
      new URL(
        "../packages/contracts/artifacts/contracts/FheProbe.sol/FheProbe.json",
        import.meta.url,
      ),
    ),
  );
  const probe = await new ContractFactory(
    artifact.abi,
    artifact.bytecode,
    wallet,
  ).deploy();
  await probe.waitForDeployment();
  const address = await probe.getAddress();
  console.log(
    "Probe",
    address,
    "deployment",
    probe.deploymentTransaction().hash,
  );
  const input = await sdk.encrypt({
    values: [{ value: 2500000n, type: "euint64" }],
    contractAddress: address,
    userAddress: wallet.address,
  });
  const tx = await probe.submit(
    input.encryptedValues[0],
    input.inputProof,
    viewer.address,
  );
  await tx.wait();
  console.log("Encrypted input", tx.hash);
  const [amount, check] = await probe.read(wallet.address);
  const read = await viewSdk.decryption.decryptValues([
    { encryptedValue: amount, contractAddress: address },
  ]);
  if (read[amount] !== 2500000n) throw Error("Wrong viewer result.");
  console.log("Authorized ephemeral viewer successfully decrypted its value.");
  let denied = false;
  try {
    await otherSdk.decryption.decryptValues([
      { encryptedValue: amount, contractAddress: address },
    ]);
  } catch (error) {
    denied = true;
    console.log("Outside viewer rejected:", error.name);
  }
  if (!denied) throw Error("Unexpected outside viewer access.");
  const proof = await sdk.decryption.decryptPublicValues([check]);
  if (proof.clearValues[check] !== true)
    throw Error("Unexpected check result.");
  await probe.finalize.staticCall(wallet.address, true, proof.decryptionProof);
  const finalize = await probe.finalize(
    wallet.address,
    true,
    proof.decryptionProof,
  );
  await finalize.wait();
  if (!(await probe.read(wallet.address))[2])
    throw Error("Proof was not finalized.");
  console.log("Signed proof verified:", finalize.hash);
} finally {
  sdk.terminate();
  viewSdk.terminate();
  otherSdk.terminate();
}

process.exit(0);
