"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Hex } from "viem";
import { collectAbi } from "../lib/collect-abi";
import {
  COLLECT,
  PROOF_WINDOW,
  collectionState,
  collectionStatuses,
  contributionState,
  encryptCollectionValue,
  isCollectionId,
  refundStatuses,
} from "../lib/collect-network";
import {
  amountUnits,
  client,
  decryptAmount,
  errorText,
  getWallet,
  money,
  TOKEN,
  tokenAbi,
  verifyResult,
  waitForTx,
} from "../lib/network";
import { Notice, TxLink, WalletButton } from "./ui";
import { useWallet } from "./use-wallet";

type State = Awaited<ReturnType<typeof collectionState>>;
type Contribution = Awaited<ReturnType<typeof contributionState>>;
type Action =
  | "close"
  | "finalize"
  | "expireUnresolved"
  | "withdraw"
  | "finalizePayout"
  | "refund"
  | "finalizeRefund";

export default function CollectionDetail({ id }: { id: string }) {
  const wallet = useWallet();
  if (!isCollectionId(id))
    return (
      <section className="workspace narrow">
        <h1>Invalid collection link</h1>
        <p>Check the link or look up a collection ID.</p>
        <Link href="/collect" className="button primary">
          Go to Collect
        </Link>
      </section>
    );
  return (
    <CollectionWorkspace
      key={id + ":" + (wallet.address ?? "public")}
      id={id}
    />
  );
}
function CollectionWorkspace({ id }: { id: Hex }) {
  const wallet = useWallet();
  const [state, setState] = useState<State>();
  const [contribution, setContribution] = useState<Contribution>();
  const [chainTime, setChainTime] = useState<bigint>();
  const [amount, setAmount] = useState("");
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Hex>();
  const [tx, setTx] = useState<Hex>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [values, setValues] = useState<Record<string, bigint>>({});
  const [link, setLink] = useState("");
  const storageKey = wallet.address
    ? "ppay-collect-tx:" + wallet.address.toLowerCase() + ":" + id
    : "";
  const refresh = useCallback(async () => {
    const [c, block, p] = await Promise.all([
      collectionState(id),
      client.getBlock(),
      wallet.address
        ? contributionState(id, wallet.address)
        : Promise.resolve(undefined),
    ]);
    setState(c);
    setChainTime(block.timestamp);
    setContribution(p);
  }, [id, wallet.address]);
  useEffect(() => {
    setLink(window.location.origin + "/collect/" + id);
    let active = true;
    const load = () =>
      refresh().catch((e) => {
        if (active) setError(errorText(e));
      });
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id, refresh]);
  useEffect(() => {
    if (!storageKey) return;
    try {
      const hash = localStorage.getItem(storageKey) ?? "";
      if (isCollectionId(hash)) {
        setPending(hash);
        setTx(hash);
      }
    } catch {}
  }, [storageKey]);

  const owner =
    !!wallet.address &&
    state?.[0].toLowerCase() === wallet.address.toLowerCase();
  const status = state?.[2] ?? 0;
  const closed =
    state !== undefined && chainTime !== undefined && chainTime >= state[1];
  const timedOut =
    state !== undefined &&
    chainTime !== undefined &&
    chainTime >= state[1] + PROOF_WINDOW;
  const canContribute = status === 1 && !closed && chainTime !== undefined;
  const locked = busy || !!pending || !wallet.address;
  const label =
    status === 1 && closed
      ? "Funding window closed"
      : collectionStatuses[status];

  function clearPending() {
    setPending(undefined);
    try {
      if (storageKey) localStorage.removeItem(storageKey);
    } catch {}
  }
  async function record(hash: Hex) {
    setTx(hash);
    setPending(hash);
    try {
      if (storageKey) localStorage.setItem(storageKey, hash);
    } catch {}
    setMessage("Waiting for testnet confirmation.");
    const receipt = await client.waitForTransactionReceipt({
      hash,
      timeout: 120000,
      confirmations: 1,
    });
    clearPending();
    if (receipt.status !== "success")
      throw Error("The transaction reverted. Nothing new was settled.");
    await refresh();
  }
  async function run(action: () => Promise<void>) {
    if (locked) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (e) {
      setError(errorText(e));
      setMessage("");
    } finally {
      setBusy(false);
    }
  }
  async function checkPending() {
    if (!pending || busy) return;
    setBusy(true);
    setError("");
    try {
      const receipt = await client.waitForTransactionReceipt({
        hash: pending,
        timeout: 30000,
      });
      clearPending();
      await refresh();
      if (receipt.status !== "success")
        throw Error("The transaction reverted. You can retry the action.");
      setMessage(
        "Transaction confirmed. Review the current collection status before continuing.",
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function reveal(handle: Hex) {
    await run(async () => {
      if (!wallet.address) return;
      setMessage("Approve the private decryption request in your wallet.");
      const wc = await getWallet(wallet.address);
      const value = await decryptAmount(wc, handle, COLLECT);
      if (wallet.isCurrent()) {
        setValues((v) => ({ ...v, [handle]: value }));
        setMessage("Amount revealed only in this browser.");
      }
    });
  }
  function prepare() {
    setError("");
    setMessage("");
    try {
      amountUnits(amount);
      setReview(true);
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function contribute() {
    await run(async () => {
      if (!wallet.address || !canContribute || !review) return;
      const wc = await getWallet(wallet.address);
      const value = amountUnits(amount);
      const current = await collectionState(id);
      if (current[2] !== 1 || (await client.getBlock()).timestamp >= current[1])
        throw Error("This collection is closed.");
      const operator = await client.readContract({
        address: TOKEN,
        abi: tokenAbi,
        functionName: "isOperator",
        args: [wallet.address, COLLECT],
      });
      if (!operator) {
        if (!wallet.isCurrent())
          throw Error("Your wallet changed before approval.");
        setMessage(
          "Approve the collection contract as a cUSDC operator for 15 minutes.",
        );
        const op = await wc.writeContract({
          account: wallet.address,
          chain: wc.chain,
          address: TOKEN,
          abi: tokenAbi,
          functionName: "setOperator",
          args: [COLLECT, Number((await client.getBlock()).timestamp) + 900],
        });
        await waitForTx(op);
      }
      setMessage("Encrypting the contribution in your browser.");
      const encrypted = await encryptCollectionValue(wc, wallet.address, value);
      if (!wallet.isCurrent())
        throw Error("Your wallet changed before the contribution.");
      setMessage("Confirm the encrypted contribution in your wallet.");
      const hash = await wc.writeContract({
        account: wallet.address,
        chain: wc.chain,
        address: COLLECT,
        abi: collectAbi,
        functionName: "contribute",
        args: [id, ...encrypted],
      });
      await record(hash);
      setReview(false);
      setAmount("");
      setMessage(
        "Contribution transaction confirmed. Reveal your credited total to verify the amount actually received by the contract.",
      );
    });
  }
  async function act(action: Action) {
    await run(async () => {
      if (!wallet.address) return;
      const wc = await getWallet(wallet.address);
      const c = await collectionState(id);
      const p = await contributionState(id, wallet.address);
      setMessage("Confirm the requested action in your wallet.");
      const base = {
        account: wallet.address,
        chain: wc.chain,
        address: COLLECT,
        abi: collectAbi,
      } as const;
      let hash: Hex;
      if (
        action === "finalize" ||
        action === "finalizePayout" ||
        action === "finalizeRefund"
      ) {
        const handle = action === "finalizeRefund" ? p[4] : c[6];
        setMessage("Requesting the signed public yes/no proof from Zama.");
        const result = await verifyResult(wc, handle);
        if (!wallet.isCurrent())
          throw Error("Your wallet changed before verification.");
        setMessage("Confirm proof verification in your wallet.");
        if (action === "finalize")
          hash = await wc.writeContract({
            ...base,
            functionName: "finalize",
            args: [id, result.value, result.proof],
          });
        else if (action === "finalizePayout")
          hash = await wc.writeContract({
            ...base,
            functionName: "finalizePayout",
            args: [id, c[7], result.value, result.proof],
          });
        else
          hash = await wc.writeContract({
            ...base,
            functionName: "finalizeRefund",
            args: [id, wallet.address, p[5], result.value, result.proof],
          });
      } else {
        if (!wallet.isCurrent())
          throw Error("Your wallet changed before settlement.");
        hash = await wc.writeContract({
          ...base,
          functionName: action,
          args: [id],
        });
      }
      await record(hash);
      setMessage(
        "Transaction confirmed. The collection status is updated below.",
      );
    });
  }
  const privateAmount = (title: string, handle: Hex) => (
    <div className="collect-private">
      <span>{title}</span>
      <strong>
        {values[handle] === undefined ? "••••••" : money(values[handle])}{" "}
        <small>cUSDC</small>
      </strong>
      <button
        className="text-link collect-reveal"
        disabled={locked}
        onClick={() => reveal(handle)}
      >
        {values[handle] === undefined ? "Reveal with wallet" : "Reveal again"}
      </button>
    </div>
  );
  const actionButton = (action: Action, text: string) => (
    <button
      className="button primary"
      disabled={locked}
      onClick={() => act(action)}
    >
      {text}
    </button>
  );
  return (
    <section className="workspace collect-workspace">
      <div className="page-head">
        <div>
          <Link className="text-link" href="/collect">
            ← All collections
          </Link>
          <h1>Confidential collection</h1>
          <p>One shared funding link. Each contribution stays encrypted.</p>
        </div>
        <WalletButton />
      </div>
      <Notice message={error} kind="error" />
      <Notice message={message} />
      <TxLink hash={tx} />
      {pending && (
        <div className="panel">
          <p>
            A transaction is awaiting confirmation. Check it before sending
            again.
          </p>
          <button
            className="button secondary"
            disabled={busy}
            onClick={checkPending}
          >
            Check pending transaction
          </button>
        </div>
      )}
      {!state ? (
        <div className="panel">
          <p>Reading collection from BNB Smart Chain testnet…</p>
          <button
            className="button secondary"
            onClick={() => refresh().catch((e) => setError(errorText(e)))}
          >
            Retry
          </button>
        </div>
      ) : status === 0 ? (
        <div className="panel">
          <h2>Collection not found</h2>
          <p>
            The link may be incorrect or the creation transaction is still
            pending.
          </p>
          <button
            className="button secondary"
            onClick={() => refresh().catch((e) => setError(errorText(e)))}
          >
            Refresh
          </button>
        </div>
      ) : (
        <div className="grid collect-grid">
          <div className="panel">
            <div className="collect-status">
              <span className="status-dot" />
              {label}
            </div>
            <h2>Collection overview</h2>
            <div className="collect-facts">
              <div>
                <span>Funding deadline (local time)</span>
                <strong>
                  {new Date(Number(state[1]) * 1000).toLocaleString()}
                </strong>
              </div>
              <div>
                <span>Beneficiary</span>
                <strong className="break-id">{state[0]}</strong>
              </div>
              <div>
                <span>Public ID</span>
                <strong className="break-id">{id}</strong>
              </div>
            </div>
            <a
              className="text-link small"
              href={"https://testnet.bscscan.com/address/" + COLLECT}
              target="_blank"
              rel="noreferrer"
            >
              View collection contract on BscScan ↗
            </a>
            <div className="collect-private">
              <span>Funding target</span>
              <strong>
                {owner && values[state[3]] !== undefined
                  ? money(values[state[3]])
                  : "••••••"}{" "}
                <small>cUSDC</small>
              </strong>
              {owner && (
                <button
                  className="text-link collect-reveal"
                  disabled={locked}
                  onClick={() => reveal(state[3])}
                >
                  Reveal target
                </button>
              )}
            </div>
            {owner && [3, 5, 6, 7].includes(status) ? (
              privateAmount("Successful pool total", state[4])
            ) : (
              <div className="collect-private">
                <span>Collected total</span>
                <strong>
                  •••••• <small>cUSDC</small>
                </strong>
                <span className="small">
                  Not public. The beneficiary may reveal the aggregate only
                  after success.
                </span>
              </div>
            )}
            <div className="field">
              <label htmlFor="collection-share">Share this public link</label>
              <input id="collection-share" readOnly value={link} />
            </div>
            <div className="actions">
              <button
                className="button secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    setMessage("Collection link copied.");
                  } catch {
                    setError("Copy the link directly from the field.");
                  }
                }}
              >
                Copy link
              </button>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => refresh().catch((e) => setError(errorText(e)))}
              >
                Refresh status
              </button>
            </div>
            {wallet.address && contribution?.[0] && (
              <>
                {privateAmount("Your credited contribution", contribution[1])}
                <p className="small">
                  This is the amount actually credited, including earlier
                  contributions from this wallet.
                </p>
              </>
            )}
          </div>
          <div className="panel">
            {canContribute ? (
              <>
                <span className="eyebrow">CONTRIBUTE</span>
                <h2>Choose your amount</h2>
                <p>
                  Confirm the funding goal with the organiser first: the private
                  target can only be revealed by their wallet. Your contribution
                  is encrypted before it leaves this browser. You can contribute
                  more than once.
                </p>
                <div className="field">
                  <label htmlFor="contribution-amount">
                    Contribution (cUSDC)
                  </label>
                  <input
                    id="contribution-amount"
                    inputMode="decimal"
                    value={amount}
                    placeholder="0.00"
                    disabled={busy || !!pending}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      setReview(false);
                    }}
                  />
                </div>
                <p className="small">
                  Only test cUSDC is accepted. Prepare confidential tokens and
                  tBNB in{" "}
                  <Link href="/wallet" className="text-link">
                    Wallet
                  </Link>
                  .
                </p>
                {review ? (
                  <div className="collect-review">
                    <strong>{money(amountUnits(amount))} cUSDC</strong>
                    <span>
                      If the target is missed, return here with this wallet to
                      request your refund. The token may credit less than
                      requested; reveal your credited amount after confirmation.
                    </span>
                    <button
                      className="button primary"
                      disabled={locked}
                      onClick={contribute}
                    >
                      Confirm contribution
                    </button>
                  </div>
                ) : (
                  <button
                    className="button primary"
                    disabled={busy || !!pending}
                    onClick={prepare}
                  >
                    Review contribution
                  </button>
                )}
              </>
            ) : (
              <>
                <span className="eyebrow">SETTLEMENT</span>
                <h2>
                  {status === 4
                    ? "Refunds"
                    : status === 7
                      ? "Payment completed"
                      : "Resolve this collection"}
                </h2>
                {status === 1 && closed && !timedOut && (
                  <>
                    <p>
                      The deadline has passed. Any connected wallet can ask the
                      contract to compare the encrypted target and total.
                    </p>
                    {actionButton("close", "Close funding window")}
                  </>
                )}
                {status === 2 && !timedOut && (
                  <>
                    <p>
                      The comparison is ready. Verify Zama’s signed yes/no
                      result onchain.
                    </p>
                    {actionButton("finalize", "Verify collection outcome")}
                  </>
                )}
                {[1, 2].includes(status) && timedOut && (
                  <>
                    <p>
                      No outcome was finalized within seven days after the
                      deadline. Open refunds instead of leaving funds locked in
                      the unresolved pool.
                    </p>
                    {actionButton(
                      "expireUnresolved",
                      "Open individual refunds",
                    )}
                  </>
                )}
                {[3, 6].includes(status) && (
                  <>
                    <p>
                      The target was met.{" "}
                      {owner
                        ? "Withdraw the encrypted pool to your wallet."
                        : "Only the beneficiary can withdraw the pool."}
                    </p>
                    {owner &&
                      actionButton(
                        "withdraw",
                        status === 6
                          ? "Retry unpaid remainder"
                          : "Withdraw pool",
                      )}
                  </>
                )}
                {status === 5 && (
                  <>
                    <p>
                      The payout transaction was submitted. Verify its signed
                      completion result before attempting another transfer.
                    </p>
                    {actionButton("finalizePayout", "Verify payout")}
                  </>
                )}
                {status === 7 && (
                  <p>The beneficiary’s payout has been verified onchain.</p>
                )}
                {status === 4 && (
                  <>
                    <p>
                      The collection did not reach a verified successful
                      outcome. Each contributing wallet can recover its own
                      credited funds.
                    </p>
                    {contribution?.[0] ? (
                      <>
                        <p className="small">
                          Your refund: {refundStatuses[contribution[3]]}
                        </p>
                        {[0, 2].includes(contribution[3]) &&
                          actionButton(
                            "refund",
                            contribution[3] === 2
                              ? "Retry unpaid refund"
                              : "Request my refund",
                          )}
                        {contribution[3] === 1 &&
                          actionButton("finalizeRefund", "Verify my refund")}
                        {contribution[3] === 3 && (
                          <Notice
                            kind="success"
                            message="Your refund was verified onchain."
                          />
                        )}
                      </>
                    ) : (
                      <p className="small">
                        Connect the wallet you used to contribute to see your
                        refund.
                      </p>
                    )}
                  </>
                )}
              </>
            )}
            {!wallet.address && (
              <p className="small">
                Connect a BSC testnet wallet to contribute, reveal amounts or
                settle.
              </p>
            )}
            <div className="collect-policy">
              <strong>What can others see?</strong>
              <p>
                Wallets, deadlines, transactions and the final outcome are
                public. Individual contributions are not available to other
                wallets. Small or colluding groups may infer amounts, especially
                after payout. Shielding or withdrawing ordinary tokens exposes
                those conversion amounts.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
