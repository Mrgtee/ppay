import { readFile, writeFile, mkdir } from "node:fs/promises";
import {
  ContractFactory,
  Wallet,
  JsonRpcProvider,
  formatEther,
  keccak256,
} from "ethers";
const rpc = process.env.BSC_TESTNET_RPC || "https://bsc-testnet.bnbchain.org";
const key = process.env.PPAY_DEPLOYER_PRIVATE_KEY;
if (!key) throw Error("A dedicated testnet deployment key is required.");
const provider = new JsonRpcProvider(rpc);
if ((await provider.getNetwork()).chainId !== 97n)
  throw Error("BSC testnet only.");
const token = "0xbD875FBC6048461f703691793049Da082CeF9e78";
if ((await provider.getCode(token)) === "0x")
  throw Error("Official test asset not found.");
const signer = new Wallet(key, provider);
console.log(
  "Deployer",
  signer.address,
  "tBNB",
  formatEther(await provider.getBalance(signer.address)),
);
const artifact = JSON.parse(
  await readFile(
    new URL(
      "../packages/contracts/artifacts/contracts/PpayCollect.sol/PpayCollect.json",
      import.meta.url,
    ),
  ),
);
await mkdir(new URL("../packages/config/", import.meta.url), {
  recursive: true,
});
const output = new URL(
  "../packages/config/collect-bsc-testnet.json",
  import.meta.url,
);
let existing;
try {
  existing = JSON.parse(await readFile(output, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
if (existing)
  throw Error(
    "Deployment manifest already exists; inspect it before redeploying.",
  );
const factory = new ContractFactory(artifact.abi, artifact.bytecode, signer);
const request = await factory.getDeployTransaction(token);
const gas = await signer.estimateGas(request);
const fees = await provider.getFeeData();
const price = fees.gasPrice ?? fees.maxFeePerGas;
if (!price || (await provider.getBalance(signer.address)) < gas * price * 2n)
  throw Error("Dedicated testnet wallet has insufficient tBNB for deployment.");
console.log("Estimated deployment gas", String(gas));
const collect = await factory.deploy(token);
const tx = collect.deploymentTransaction();
console.log("Deployment submitted:", tx.hash);
const receipt = await tx.wait();
const address = await collect.getAddress();
if (receipt.status !== 1 || (await collect.token()) !== token)
  throw Error("Deployment verification failed.");
const manifest = {
  chainId: 97,
  network: "BSC testnet",
  address,
  token,
  transactionHash: tx.hash,
  blockNumber: receipt.blockNumber,
  deployer: signer.address,
  gasUsed: receipt.gasUsed.toString(),
  runtimeBytecodeHash: keccak256(await provider.getCode(address)),
  compiler: "0.8.28",
  fheSolidity: "0.14.9",
};
await writeFile(output, JSON.stringify(manifest, null, 2) + "\n", {
  flag: "wx",
});
console.log(JSON.stringify(manifest, null, 2));
