import {
  getAddress,
  parseAbiItem,
  type Address,
  type Hex,
  type WalletClient,
} from "viem";
import { collectAbi } from "./collect-abi";
import { collectDeployment } from "./collect-deployment";
import { client, logClient, getSdk } from "./network";

export const COLLECT = getAddress(collectDeployment.address);
export const COLLECT_START = BigInt(collectDeployment.blockNumber);
export const PROOF_WINDOW = 7n * 86400n;
export const collectionStatuses = [
  "Not found",
  "Accepting contributions",
  "Awaiting proof",
  "Target reached",
  "Refunds available",
  "Verifying payout",
  "Payout incomplete",
  "Paid",
];
export const refundStatuses = [
  "Available",
  "Verifying refund",
  "Refund incomplete",
  "Refunded",
];
export const isCollectionId = (value: string): value is Hex =>
  /^0x[0-9a-fA-F]{64}$/.test(value);

export const collectionState = (id: Hex) =>
  client.readContract({
    address: COLLECT,
    abi: collectAbi,
    functionName: "getCollection",
    args: [id],
  });
export const contributionState = (id: Hex, address: Address) =>
  client.readContract({
    address: COLLECT,
    abi: collectAbi,
    functionName: "getContribution",
    args: [id, address],
  });
export async function encryptCollectionValue(
  wallet: WalletClient,
  address: Address,
  amount: bigint,
) {
  const sdk = await getSdk(wallet);
  try {
    const result = await sdk.encrypt({
      values: [{ value: amount, type: "euint64" }],
      contractAddress: COLLECT,
      userAddress: address,
    });
    return [result.encryptedValues[0], result.inputProof] as const;
  } finally {
    sdk.terminate();
  }
}
const created = parseAbiItem(
  "event CollectionCreated(bytes32 indexed id, address indexed beneficiary, uint64 deadline)",
);
const contributed = parseAbiItem(
  "event Contributed(bytes32 indexed id, address indexed contributor)",
);
export async function findCollections(address: Address, end?: bigint) {
  const toBlock = end ?? (await client.getBlockNumber());
  if (toBlock < COLLECT_START) return { ids: [] as Hex[], next: undefined };
  const fromBlock =
    toBlock > COLLECT_START + 9999n ? toBlock - 9999n : COLLECT_START;
  const [own, joined] = await Promise.all([
    logClient.getLogs({
      address: COLLECT,
      event: created,
      args: { beneficiary: address },
      fromBlock,
      toBlock,
    }),
    logClient.getLogs({
      address: COLLECT,
      event: contributed,
      args: { contributor: address },
      fromBlock,
      toBlock,
    }),
  ]);
  const ids = [
    ...new Set(
      [...own, ...joined].flatMap((log) => (log.args.id ? [log.args.id] : [])),
    ),
  ];
  return { ids, next: fromBlock > COLLECT_START ? fromBlock - 1n : undefined };
}
