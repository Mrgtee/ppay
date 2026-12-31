"use client";
import { useEffect, useState } from "react";
import { encodeAbiParameters, keccak256, parseAbiItem, type Hex } from "viem";
import {
  batchNames,
  batchState,
  client,
  logClient,
  decryptAmount,
  errorText,
  getWallet,
  money,
  paymentNames,
  paymentState,
  requireEscrow,
  START_BLOCK,
  verifyResult,
  waitForTx,
} from "../lib/network";
import { escrowAbi } from "../lib/escrow-abi";
import { createReceipt } from "../lib/receipt";
import { useWallet } from "./use-wallet";
import { DeploymentNotice, Notice, TxLink, WalletButton } from "./ui";

type Batch = Awaited<ReturnType<typeof batchState>>;
type Payment = Awaited<ReturnType<typeof paymentState>>;
type Item = { id: Hex; payment?: Payment; batch: Batch; batchId: Hex };
const batchEvent = parseAbiItem(
  "event BatchCreated(bytes32 indexed batchId,address indexed payer,uint64 expiry,uint16 count)",
);
const transferEvent = parseAbiItem(
  "event PaymentTransferStarted(bytes32 indexed paymentId,address indexed destination,uint32 attempt,bool recovery)",
);
function paymentId(batch: Hex, index: number) {
  return keccak256(
    encodeAbiParameters(
      [{ type: "bytes32" }, { type: "uint256" }],
      [batch, BigInt(index)],
    ),
  );
}
export default function ActivityPanel({
  initialLookup = "",
}: {
  initialLookup?: string;
}) {
  const wallet = useWallet();
  const [items, setItems] = useState<Item[]>([]),
    [cursor, setCursor] = useState<bigint>(),
    [lookup, setLookup] = useState(initialLookup);
  const [amounts, setAmounts] = useState<Record<string, bigint>>({});
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [tx, setTx] = useState<Hex>();
  useEffect(() => {
    setItems([]);
    setAmounts({});
    setCursor(undefined);
  }, [wallet.address]);
  async function entries(batchId: Hex): Promise<Item[]> {
    const b = await batchState(batchId);
    if (b[3] === 0) return [];
    const rows = await Promise.all(
      Array.from({ length: b[2] }, async (_, i) => {
        const id = paymentId(batchId, i);
        return { id, payment: await paymentState(id), batch: b, batchId };
      }),
    );
    return [{ id: batchId, batchId, batch: b }, ...rows];
  }
  function merge(newItems: Item[]) {
    setItems((old) => {
      const m = new Map(old.map((i) => [i.id, i]));
      for (const item of newItems) m.set(item.id, item);
      return [...m.values()];
    });
  }
  async function load(older = false) {
    if (!wallet.address) return;
    setBusy(true);
    setError("");
    try {
      const to =
        older && cursor !== undefined ? cursor : await client.getBlockNumber();
      const from = to > START_BLOCK + 9999n ? to - 9999n : START_BLOCK;
      const [batches, transfers] = await Promise.all([
        logClient.getLogs({
          address: requireEscrow(),
          event: batchEvent,
          args: { payer: wallet.address },
          fromBlock: from,
          toBlock: to,
        }),
        logClient.getLogs({
          address: requireEscrow(),
          event: transferEvent,
          args: { destination: wallet.address },
          fromBlock: from,
          toBlock: to,
        }),
      ]);
      const batchesFound = await Promise.all(
        batches
          .filter((l) => l.args.batchId)
          .map((l) => entries(l.args.batchId!)),
      );
      const paymentsFound = await Promise.all(
        transfers
          .filter((l) => l.args.paymentId)
          .map(async (l) => {
            const id = l.args.paymentId!,
              p = await paymentState(id),
              b = await batchState(p[0]);
            return { id, payment: p, batch: b, batchId: p[0] };
          }),
      );
      if (!older) setItems([]);
      merge([...batchesFound.flat(), ...paymentsFound]);
      setCursor(from > START_BLOCK ? from - 1n : undefined);
      setMessage(
        "Loaded " +
          (to - from + 1n).toString() +
          " blocks. Look up an ID directly if its transaction is older.",
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function find() {
    if (!/^0x[0-9a-fA-F]{64}$/.test(lookup)) {
      setError("Enter a full batch or payment ID.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const id = lookup as Hex,
        p = await paymentState(id);
      if (p[3] !== 0) {
        merge([
          { id, payment: p, batch: await batchState(p[0]), batchId: p[0] },
        ]);
      } else {
        const found = await entries(id);
        if (!found.length) throw Error("No payment or batch matches this ID.");
        merge(found);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function act(
    item: Item,
    action:
      | "reveal"
      | "funding"
      | "recover"
      | "retry"
      | "paymentProof"
      | "refund"
      | "refundProof"
      | "receipt",
  ) {
    if (!wallet.address) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const wc = await getWallet(wallet.address),
        address = requireEscrow(),
        account = wallet.address;
      if (action === "reveal") {
        const payer = item.batch[0].toLowerCase() === account.toLowerCase();
        const handle = item.payment
          ? payer
            ? item.payment[4]
            : item.payment[6]
          : item.batch[4];
        const value = await decryptAmount(wc, handle, address);
        if (wallet.isCurrent())
          setAmounts((prev) => ({ ...prev, [item.id]: value }));
        return;
      }
      if (action === "receipt") {
        setMessage("Sign a receipt that includes the decrypted amount.");
        const receipt = await createReceipt(item.id, account);
        if (!wallet.isCurrent())
          throw Error("Wallet changed before the receipt could be downloaded.");
        const blob = new Blob([JSON.stringify(receipt, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "ppay-receipt-" + item.id.slice(2, 10) + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setMessage(
          "Signed receipt downloaded. It contains a plaintext amount; share it only when intended.",
        );
        return;
      }
      let hash: Hex;
      if (action === "funding") {
        const r = await verifyResult(wc, item.batch[5]);
        hash = await wc.writeContract({
          address,
          abi: escrowAbi,
          functionName: "finalizeFunding",
          args: [item.id, r.value, r.proof],
          chain: wc.chain,
          account,
        });
      } else if (action === "recover") {
        hash = await wc.writeContract({
          address,
          abi: escrowAbi,
          functionName: "recover",
          args: [item.id],
          chain: wc.chain,
          account,
        });
      } else if (action === "retry") {
        hash = await wc.writeContract({
          address,
          abi: escrowAbi,
          functionName: "retryPayment",
          args: [item.id],
          chain: wc.chain,
          account,
        });
      } else if (action === "paymentProof" && item.payment) {
        const r = await verifyResult(wc, item.payment[7]);
        hash = await wc.writeContract({
          address,
          abi: escrowAbi,
          functionName: "finalizePayment",
          args: [item.id, item.payment[8], r.value, r.proof],
          chain: wc.chain,
          account,
        });
      } else if (action === "refund") {
        hash = await wc.writeContract({
          address,
          abi: escrowAbi,
          functionName: "refundFailedBatch",
          args: [item.id],
          chain: wc.chain,
          account,
        });
      } else if (action === "refundProof") {
        const r = await verifyResult(wc, item.batch[5]);
        hash = await wc.writeContract({
          address,
          abi: escrowAbi,
          functionName: "finalizeFailedRefund",
          args: [item.id, item.batch[6], r.value, r.proof],
          chain: wc.chain,
          account,
        });
      } else throw Error("No pending action.");
      setTx(hash);
      await waitForTx(hash);
      setMessage("Transaction confirmed. Check the updated status.");
      if (item.payment) {
        merge([
          {
            ...item,
            payment: await paymentState(item.id),
            batch: await batchState(item.batchId),
          },
        ]);
      } else {
        merge(await entries(item.id));
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="workspace">
      <div className="page-head">
        <div>
          <span className="eyebrow">Payment history</span>
          <h1>Activity</h1>
          <p>
            Track payments, verify public settlement status or recover expired
            funds. Only an authorized wallet can reveal an amount.
          </p>
        </div>
        <WalletButton busy={wallet.connecting || busy} />
      </div>
      <DeploymentNotice />
      <div className="panel">
        <div className="actions">
          <button
            className="button primary"
            disabled={!wallet.address || busy}
            onClick={() => load()}
          >
            Load my recent activity
          </button>
          {cursor !== undefined && (
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => load(true)}
            >
              Load older activity
            </button>
          )}
        </div>
        <div className="field" style={{ marginTop: 20 }}>
          <label htmlFor="activity-id">Look up batch or payment ID</label>
          <input
            id="activity-id"
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
            placeholder="0x…"
          />
        </div>
        <button className="button secondary" disabled={busy} onClick={find}>
          Look up
        </button>
        <Notice message={wallet.error} kind="error" />
        <Notice message={error} kind="error" />
        <Notice message={message} />
        <TxLink hash={tx} />
        {!items.length && (
          <p className="muted small" style={{ marginTop: 20 }}>
            Connect your wallet to see recent payments, or look up a public
            payment ID.
          </p>
        )}
        {items.map((item) => {
          const p = item.payment,
            b = item.batch,
            owner = wallet.address?.toLowerCase() === b[0].toLowerCase(),
            locked =
              !!p && wallet.address?.toLowerCase() === p[2].toLowerCase(),
            expired = BigInt(Math.floor(Date.now() / 1000)) >= b[1];
          return (
            <article key={item.id} className="record">
              <div className="record-header">
                <strong>
                  {p ? "Payment" : "Batch"} · {item.id.slice(0, 10)}…
                  {item.id.slice(-5)}
                </strong>
                <span className="pill">
                  {p
                    ? b[3] !== 2
                      ? "Funding not confirmed"
                      : expired && p[3] === 1
                        ? "Expired"
                        : paymentNames[p[3]]
                    : batchNames[b[3]]}
                </span>
              </div>
              <p className="small wrap muted">{item.id}</p>
              <p className="small">
                <span className="activity-amount">
                  {amounts[item.id] !== undefined
                    ? money(amounts[item.id]) + " cUSDC"
                    : "Amount hidden"}
                </span>{" "}
                {p && p[2] !== "0x0000000000000000000000000000000000000000" && (
                  <span className="muted">· {p[2].slice(0, 8)}…</span>
                )}
              </p>
              <div className="actions">
                {(owner || locked) && (
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => {
                      if (amounts[item.id] === undefined) {
                        void act(item, "reveal");
                      } else {
                        setAmounts((previous) => {
                          const next = { ...previous };
                          delete next[item.id];
                          return next;
                        });
                      }
                    }}
                  >
                    {amounts[item.id] === undefined
                      ? "Reveal amount"
                      : "Hide amount"}
                  </button>
                )}
                {p && (owner || locked) && (p[3] === 4 || p[3] === 7) && (
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => act(item, "receipt")}
                  >
                    Download signed receipt
                  </button>
                )}
                {!p && b[3] === 1 && (
                  <button
                    className="button primary"
                    disabled={!wallet.address || busy}
                    onClick={() => act(item, "funding")}
                  >
                    Verify funding
                  </button>
                )}
                {!p && owner && (b[3] === 3 || b[3] === 5) && (
                  <button
                    className="button primary"
                    disabled={busy}
                    onClick={() => act(item, "refund")}
                  >
                    Refund actual funding
                  </button>
                )}
                {!p && b[3] === 4 && (
                  <button
                    className="button primary"
                    disabled={!wallet.address || busy}
                    onClick={() => act(item, "refundProof")}
                  >
                    Verify refund
                  </button>
                )}
                {p && owner && b[3] === 2 && p[3] === 1 && expired && (
                  <button
                    className="button primary"
                    disabled={busy}
                    onClick={() => act(item, "recover")}
                  >
                    Recover unclaimed funds
                  </button>
                )}
                {p && locked && (p[3] === 3 || p[3] === 6) && (
                  <button
                    className="button primary"
                    disabled={busy}
                    onClick={() => act(item, "retry")}
                  >
                    Retry remaining amount
                  </button>
                )}
                {p && (p[3] === 2 || p[3] === 5) && (
                  <button
                    className="button primary"
                    disabled={!wallet.address || busy}
                    onClick={() => act(item, "paymentProof")}
                  >
                    Verify settlement
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
