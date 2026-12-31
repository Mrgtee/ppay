"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { privateKeyToAccount } from "viem/accounts";
import { needsCode, openFragment } from "../lib/link-crypto";
import type { Hex } from "viem";
import {
  batchState,
  claimTypes,
  decryptAmount,
  errorText,
  getLinkWallet,
  getWallet,
  money,
  paymentNames,
  paymentState,
  requireEscrow,
  verifyResult,
  waitForTx,
} from "../lib/network";
import { escrowAbi } from "../lib/escrow-abi";
import { useWallet } from "./use-wallet";
import { DeploymentNotice, Notice, TxLink, WalletButton } from "./ui";

export default function ClaimForm({ id }: { id: string }) {
  const wallet = useWallet();
  const [protectedFragment, setProtectedFragment] = useState(""),
    [code, setCode] = useState(""),
    [note, setNote] = useState("");
  const [key, setKey] = useState<Hex>(),
    [payment, setPayment] =
      useState<Awaited<ReturnType<typeof paymentState>>>(),
    [batch, setBatch] = useState<Awaited<ReturnType<typeof batchState>>>();
  const [amount, setAmount] = useState<bigint>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [tx, setTx] = useState<Hex>(),
    [ready, setReady] = useState(false);
  const valid = /^0x[0-9a-fA-F]{64}$/.test(id),
    paymentId = id as Hex;
  useEffect(() => {
    let alive = true;
    const fragment = window.location.hash.slice(1);
    setKey(undefined);
    setNote("");
    setAmount(undefined);
    setProtectedFragment("");
    setCode("");
    setReady(false);
    if (fragment)
      history.replaceState(history.state, "", window.location.pathname);
    if (needsCode(fragment)) {
      setProtectedFragment(fragment);
      setReady(true);
    } else if (fragment && valid) {
      openFragment(fragment, paymentId)
        .then((value) => {
          if (alive) {
            setKey(value.key);
            setNote(value.note);
          }
        })
        .catch(() => {
          if (alive) setError("Invalid payment credential.");
        })
        .finally(() => {
          if (alive) setReady(true);
        });
    } else setReady(true);
    return () => {
      alive = false;
    };
  }, [paymentId, valid]);
  async function unlock() {
    setBusy(true);
    setError("");
    try {
      const value = await openFragment(protectedFragment, paymentId, code);
      setKey(value.key);
      setNote(value.note);
      setCode("");
      setProtectedFragment("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const refresh = useCallback(async () => {
    if (!valid) return;
    try {
      const p = await paymentState(paymentId);
      setPayment(p);
      if (p[3] !== 0) setBatch(await batchState(p[0]));
    } catch (e) {
      setError(errorText(e));
    }
  }, [paymentId, valid]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const matches = !!(
    key &&
    payment &&
    privateKeyToAccount(key).address.toLowerCase() === payment[1].toLowerCase()
  );
  const expired = batch
    ? BigInt(Math.floor(Date.now() / 1000)) >= batch[1]
    : false;
  const active = payment?.[3] === 1 && batch?.[3] === 2 && !expired && matches;
  const locked =
    !!wallet.address &&
    payment?.[2].toLowerCase() === wallet.address.toLowerCase();
  async function reveal() {
    if (!key || !payment || !matches) return;
    setBusy(true);
    setError("");
    try {
      setAmount(
        await decryptAmount(getLinkWallet(key), payment[4], requireEscrow()),
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function finalize() {
    if (!wallet.address) return;
    const wc = await getWallet(wallet.address),
      address = requireEscrow();
    const p = await paymentState(paymentId);
    if (p[3] !== 2 && p[3] !== 5)
      throw Error("This payment is not awaiting proof.");
    setMessage("Verifying the encrypted transfer result…");
    const result = await verifyResult(wc, p[7]);
    setMessage("Confirm settlement verification in your wallet.");
    const hash = await wc.writeContract({
      account: wallet.address,
      chain: wc.chain,
      address,
      abi: escrowAbi,
      functionName: "finalizePayment",
      args: [paymentId, p[8], result.value, result.proof],
    });
    setTx(hash);
    await waitForTx(hash);
    const after = await paymentState(paymentId);
    setPayment(after);
    if (after[3] === 4)
      setMessage(
        "Payment claimed. Your confidential wallet balance contains the transfer.",
      );
    else if (after[3] === 7) setMessage("Payment recovered.");
    else
      setMessage(
        "The transfer is incomplete. Only the locked receiving wallet can retry the remainder.",
      );
  }
  async function claim() {
    if (!wallet.address || !key || !batch || !active) return;
    setBusy(true);
    setError("");
    try {
      const address = requireEscrow(),
        wc = await getWallet(wallet.address),
        deadline = batch[1];
      const signature = await privateKeyToAccount(key).signTypedData({
        domain: {
          name: "Ppay",
          version: "1",
          chainId: 97,
          verifyingContract: address,
        },
        types: claimTypes,
        primaryType: "Claim",
        message: { paymentId, recipient: wallet.address, nonce: 0n, deadline },
      });
      setMessage("Review the claim in your receiving wallet.");
      const hash = await wc.writeContract({
        account: wallet.address,
        chain: wc.chain,
        address,
        abi: escrowAbi,
        functionName: "claim",
        args: [paymentId, wallet.address, deadline, signature],
      });
      setTx(hash);
      await waitForTx(hash);
      await refresh();
      await finalize();
    } catch (e) {
      setError(errorText(e));
      setMessage("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  async function resume(retry: boolean) {
    if (!wallet.address) return;
    setBusy(true);
    setError("");
    try {
      if (retry) {
        const wc = await getWallet(wallet.address);
        const hash = await wc.writeContract({
          account: wallet.address,
          chain: wc.chain,
          address: requireEscrow(),
          abi: escrowAbi,
          functionName: "retryPayment",
          args: [paymentId],
        });
        setTx(hash);
        await waitForTx(hash);
      }
      await finalize();
    } catch (e) {
      setError(errorText(e));
      setMessage("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  const status = !valid
    ? "Invalid payment link"
    : !payment
      ? "Checking payment…"
      : payment[3] === 0
        ? "Payment not found"
        : batch?.[3] !== 2
          ? "Funding not confirmed"
          : expired && payment[3] === 1
            ? "Link expired"
            : paymentNames[payment[3]];
  return (
    <section className="workspace narrow">
      <div className="page-head">
        <div>
          <span className="eyebrow">Private payment</span>
          <h1>Claim your payment</h1>
        </div>
        <WalletButton busy={wallet.connecting || busy} />
      </div>
      <DeploymentNotice />
      <div className="panel center">
        <img
          className="claim-visual"
          src="/brand/envelope.webp"
          alt="Private payment envelope"
        />
        <span className="pill">{status}</span>
        <div className="claim-number">
          {amount === undefined ? "••••" : money(amount)}{" "}
          <span className="small">cUSDC</span>
        </div>
        <p className="muted">
          Zama keeps the allocation encrypted onchain. Your link can reveal only
          this payment; no other recipient’s amount is available through it.
        </p>
        {ready && !key && !protectedFragment && payment?.[3] === 1 && (
          <Notice
            kind="error"
            message="The private credential is missing. Open the original shared link, rather than this address."
          />
        )}
        {ready && key && payment && payment[3] !== 0 && !matches && (
          <Notice
            kind="error"
            message="This credential does not match the payment. Ask the sender for the original link."
          />
        )}
        {protectedFragment && (
          <div className="field">
            <label htmlFor="unlock">Unlock code</label>
            <input
              id="unlock"
              value={code}
              type="password"
              autoComplete="off"
              disabled={busy}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Code shared separately"
            />
            <button
              className="button primary full"
              disabled={!code || busy}
              onClick={unlock}
            >
              Unlock payment
            </button>
          </div>
        )}
        {matches && note && (
          <div className="notice">
            <strong>Message from sender</strong>
            <p style={{ margin: "8px 0 0" }}>{note}</p>
          </div>
        )}
        {matches && batch?.[3] === 2 && (
          <button
            className="button secondary full"
            onClick={() =>
              amount === undefined ? reveal() : setAmount(undefined)
            }
            disabled={busy}
          >
            {amount === undefined ? "Reveal amount" : "Hide amount"}
          </button>
        )}
        <div className="details">
          <div className="detail">
            <span>Receiving wallet</span>
            <strong>{wallet.address || "Not connected"}</strong>
          </div>
          <div className="detail">
            <span>Network</span>
            <strong>BNB Chain testnet</strong>
          </div>
          {batch && (
            <div className="detail">
              <span>Expires</span>
              <strong>
                {new Date(Number(batch[1]) * 1000).toLocaleString()}
              </strong>
            </div>
          )}
        </div>
        {active && (
          <button
            className="button primary full"
            disabled={!wallet.address || busy || amount === undefined}
            onClick={claim}
          >
            Claim payment
          </button>
        )}
        {locked && payment?.[3] === 2 && (
          <button
            className="button primary full"
            disabled={busy}
            onClick={() => resume(false)}
          >
            Resume settlement verification
          </button>
        )}
        {locked && payment?.[3] === 3 && (
          <button
            className="button primary full"
            disabled={busy}
            onClick={() => resume(true)}
          >
            Retry unpaid remainder
          </button>
        )}
        <Notice message={wallet.error} kind="error" />
        <Notice message={error} kind="error" />
        <Notice
          message={message}
          kind={payment?.[3] === 4 ? "success" : "pending"}
        />
        <TxLink hash={tx} />
        <p className="small muted">
          A claim requires testnet gas. Never share your private link or wallet
          credentials with anybody you don't trust.
        </p>
        <Link className="text-link small" href="/wallet">
          Get testnet gas and view wallet
        </Link>
      </div>
    </section>
  );
}
