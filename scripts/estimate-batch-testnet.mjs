import { readFile, writeFile } from "node:fs/promises";
import {
  createPublicClient,
  createWalletClient,
  http,
  toHex,
  parseAbi,
} from "viem";
import { bscTestnet } from "viem/chains";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet as fheChain } from "@zama-fhe/sdk/chains";
import { randomBytes } from "node:crypto";
const key = process.env.PPAY_DEPLOYER_PRIVATE_KEY;
if (!key)
  throw Error("Dedicated testnet signer required for input authorization.");
const account = privateKeyToAccount(key),
  rpc = process.env.BSC_TESTNET_RPC || fheChain.network,
  client = createPublicClient({ chain: bscTestnet, transport: http(rpc) });
const deployment = JSON.parse(
  await readFile(
    new URL("../packages/config/bsc-testnet.json", import.meta.url),
    "utf8",
  ),
);
const artifact = JSON.parse(
  await readFile(
    new URL(
      "../packages/contracts/artifacts/contracts/PpayEscrow.sol/PpayEscrow.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
if ((await client.getChainId()) !== 97 || deployment.chainId !== 97)
  throw Error("Testnet only.");
const operator = await client.readContract({
  address: deployment.token,
  abi: parseAbi(["function isOperator(address,address) view returns(bool)"]),
  functionName: "isOperator",
  args: [account.address, deployment.address],
});
if (!operator)
  throw Error(
    "Existing operator approval expired. No approval is issued by this read-only script.",
  );
const sdk = new ZamaSDK(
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
const results = [];
try {
  for (const count of [5, 10]) {
    const started = Date.now(),
      salt = toHex(randomBytes(32));
    const input = await sdk.encrypt({
      values: Array.from({ length: count }, () => ({
        value: 10000n,
        type: "euint64",
      })),
      contractAddress: deployment.address,
      userAddress: account.address,
    });
    const expiry = (await client.getBlock()).timestamp + 600n;
    try {
      const gas = await client.estimateContractGas({
        account,
        address: deployment.address,
        abi: artifact.abi,
        functionName: "createBatch",
        args: [
          salt,
          Array.from(
            { length: count },
            () => privateKeyToAccount(generatePrivateKey()).address,
          ),
          expiry,
          input.encryptedValues,
          input.inputProof,
        ],
      });
      results.push({
        count,
        gasEstimate: gas.toString(),
        encryptionAndEstimateMs: Date.now() - started,
      });
      console.log(count, "rows estimated", gas.toString(), "gas");
    } catch (error) {
      results.push({
        count,
        error: error.shortMessage || error.message.split("\n")[0],
        encryptionAndEstimateMs: Date.now() - started,
      });
      console.log(count, "rows estimation failed", results.at(-1).error);
    }
  }
  await writeFile(
    new URL("../packages/config/batch-estimates.json", import.meta.url),
    JSON.stringify(
      {
        chainId: 97,
        kind: "read-only estimates, not executed transactions",
        results,
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  sdk.terminate();
}
process.exit(0);
