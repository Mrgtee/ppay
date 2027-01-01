import {
  createPublicClient,
  decodeEventLog,
  getAddress,
  http,
  isAddress,
  parseAbiItem,
  type Hex,
} from "viem";
import { deployment } from "./deployment";

// Keep this server-side reader independent of the wallet and FHE SDK.
const blockRpc =
  process.env.NEXT_PUBLIC_BSC_LOG_RPC ||
  "https://bsc-testnet-rpc.publicnode.com";
const receiptRpc =
  process.env.NEXT_PUBLIC_BSC_RPC || "https://bsc-testnet.bnbchain.org";
const logClient = createPublicClient({
  transport: http(blockRpc, { timeout: 8000, retryCount: 0 }),
});
const client = createPublicClient({
  transport: http(receiptRpc, { timeout: 8000, retryCount: 0 }),
});
const START_BLOCK = BigInt(
  process.env.NEXT_PUBLIC_ESCROW_START_BLOCK || deployment.blockNumber,
);
function requireEscrow() {
  const address = process.env.NEXT_PUBLIC_ESCROW_ADDRESS || deployment.address;
  if (!isAddress(address)) throw Error("Invalid testnet escrow address");
  return getAddress(address);
}

const verifiedEvent = parseAbiItem(
  "event PaymentTransferVerified(bytes32 indexed paymentId, uint32 attempt, bool complete)",
);

const recordedHashes = [
  "0xf77884710aa763577d36c5e7f685ffcc4c24debb06efa959f9ddd3b7716a0052",
  "0x999e22891dfdda8775e99a912fd280b73afbcacdeab2a0cd4ded02944ea6394d",
] as const satisfies readonly Hex[];

export type Settlement = {
  paymentId: Hex;
  transactionHash: Hex;
  block: string;
};
export type SettlementFeed = {
  entries: Settlement[];
  source: "recent" | "recorded" | "empty" | "unavailable";
  latestBlock: string | null;
  checkedAt: string;
};

// Only successful completion events from Ppay's escrow are eligible. The
// public event contains a payment ID and a boolean, never a cleartext amount.
export async function readPublicSettlements(): Promise<SettlementFeed> {
  const address = requireEscrow();
  let latestBlock: bigint | undefined;
  let recent: Settlement[] = [];
  let scanSucceeded = false;
  try {
    latestBlock = await logClient.getBlockNumber();
    // Bound each request to a short recent window; never scan the entire chain.
    const fromBlock =
      latestBlock > START_BLOCK + 1500n ? latestBlock - 1500n : START_BLOCK;
    if (latestBlock >= fromBlock) {
      const events = await logClient.getLogs({
        address,
        event: verifiedEvent,
        fromBlock,
        toBlock: latestBlock,
        strict: true,
      });
      recent = events
        .filter((event) => event.args.complete && !event.removed)
        .reverse()
        .slice(0, 6)
        .map((event) => ({
          paymentId: event.args.paymentId,
          transactionHash: event.transactionHash,
          block: event.blockNumber.toString(),
        }));
    }
    scanSucceeded = true;
  } catch {
    // A provider outage must not become invented activity.
  }
  const recorded = recent.length
    ? []
    : await Promise.allSettled(
        recordedHashes.map(async (hash): Promise<Settlement | undefined> => {
          const receipt = await client.getTransactionReceipt({ hash });
          if (receipt.status !== "success") return;
          for (const log of receipt.logs) {
            if (log.address.toLowerCase() !== address.toLowerCase()) continue;
            try {
              const event = decodeEventLog({
                abi: [verifiedEvent],
                data: log.data,
                topics: log.topics,
              });
              if (event.args.complete) {
                return {
                  paymentId: event.args.paymentId,
                  transactionHash: receipt.transactionHash,
                  block: receipt.blockNumber.toString(),
                };
              }
            } catch {
              // Other contract events are not settlement evidence.
            }
          }
        }),
      );
  const entries = recent.length
    ? recent
    : recorded.flatMap((result) =>
        result.status === "fulfilled" && result.value ? [result.value] : [],
      );
  return {
    entries,
    source: recent.length
      ? "recent"
      : entries.length
        ? "recorded"
        : scanSucceeded
          ? "empty"
          : "unavailable",
    latestBlock: latestBlock?.toString() ?? null,
    checkedAt: new Date().toISOString(),
  };
}
