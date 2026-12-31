import { createPublicClient, http, parseAbi, getAddress } from "viem";
import { bscTestnet as chain } from "viem/chains";
import { bscTestnet as fhe } from "@zama-fhe/sdk/chains";

const rpc = process.env.BSC_TESTNET_RPC || chain.rpcUrls.default.http[0];
const client = createPublicClient({
  chain,
  transport: http(rpc, { timeout: 15000, retryCount: 1 }),
});
const tokens = {
  confidential: getAddress(
    "0xbD875FBC6048461f703691793049Da082CeF9e78".toLowerCase(),
  ),
  underlying: getAddress(
    "0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc".toLowerCase(),
  ),
};
const addresses = {
  ...tokens,
  acl: fhe.aclContractAddress,
  kms: fhe.kmsContractAddress,
  inputVerifier: fhe.inputVerifierContractAddress,
  coprocessor: "0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08",
};
const chainId = await client.getChainId();
if (chainId !== 97)
  throw Error("Wrong network; only BSC testnet is supported.");
console.log(
  "BSC testnet:",
  chainId,
  "block:",
  String(await client.getBlockNumber()),
);
for (const [label, address] of Object.entries(addresses)) {
  const code = await client.getBytecode({ address });
  if (!code || code === "0x") throw Error(label + " has no deployed code");
  console.log(label, address, (code.length - 2) / 2, "bytes");
}
const abi = parseAbi([
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function underlying() view returns (address)",
  "function confidentialBalanceOf(address) view returns (bytes32)",
  "function isOperator(address,address) view returns (bool)",
]);
for (const [label, address] of Object.entries(tokens)) {
  for (const fn of ["name", "symbol", "decimals"]) {
    console.log(
      label,
      fn,
      await client.readContract({ address, abi, functionName: fn }),
    );
  }
}
console.log(
  "wrapper underlying:",
  await client.readContract({
    address: tokens.confidential,
    abi,
    functionName: "underlying",
  }),
);
const test = "0x0000000000000000000000000000000000000001";
console.log(
  "balance handle:",
  await client.readContract({
    address: tokens.confidential,
    abi,
    functionName: "confidentialBalanceOf",
    args: [test],
  }),
);
console.log(
  "operator:",
  await client.readContract({
    address: tokens.confidential,
    abi,
    functionName: "isOperator",
    args: [test, test],
  }),
);
console.log("Read-only network checks passed. No payment has been executed.");
