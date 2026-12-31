import { parseAbiItem, verifyMessage, type Address, type Hex } from "viem";
import {
  client,
  logClient,
  decryptAmount,
  getWallet,
  paymentState,
  requireEscrow,
  START_BLOCK,
  TOKEN,
  money,
} from "./network";

const event = parseAbiItem(
  "event PaymentTransferVerified(bytes32 indexed paymentId,uint32 attempt,bool complete)",
);

/** The signer attests to an amount they are entitled to decrypt. This is not a public KMS amount proof. */
export async function createReceipt(paymentId: Hex, account: Address) {
  const p = await paymentState(paymentId);
  if (p[3] !== 4 && p[3] !== 7)
    throw Error(
      "Only a verified claimed or recovered payment can have a receipt.",
    );
  const escrow = requireEscrow(),
    wallet = await getWallet(account);
  const amount = await decryptAmount(wallet, p[6], escrow);
  const latest = await client.getBlockNumber();
  let logs;
  try {
    logs = await logClient.getLogs({
      address: escrow,
      event,
      args: { paymentId },
      fromBlock: START_BLOCK,
      toBlock: latest,
    });
  } catch {
    const from = latest > START_BLOCK + 9999n ? latest - 9999n : START_BLOCK;
    logs = await logClient.getLogs({
      address: escrow,
      event,
      args: { paymentId },
      fromBlock: from,
      toBlock: latest,
    });
  }
  const confirmed = logs.findLast(
    (log) => log.args.complete && log.args.attempt === p[8],
  );
  if (!confirmed?.transactionHash)
    throw Error(
      "The finalization transaction could not be found. Try again using a historical testnet RPC.",
    );
  const receipt = {
    type: "Ppay payment receipt v1",
    network: "BNB Smart Chain testnet",
    chainId: 97,
    contract: escrow,
    paymentId,
    asset: TOKEN,
    amountBaseUnits: amount.toString(),
    decimals: 6,
    amount: money(amount).replaceAll(",", ""),
    status: p[3] === 4 ? "claimed" : "recovered",
    settlementTransaction: confirmed.transactionHash,
    attestedBy: account,
    issuedAt: new Date().toISOString(),
  };
  const signedMessage = JSON.stringify(receipt);
  const signature = await wallet.signMessage({
    account,
    message: signedMessage,
  });
  if (
    !(await verifyMessage({
      address: account,
      message: signedMessage,
      signature,
    }))
  )
    throw Error("Receipt signature could not be verified.");
  return {
    ...receipt,
    signedMessage,
    signature,
    notice:
      "Account attestation, not a publicly verifiable proof of the confidential amount.",
  };
}
