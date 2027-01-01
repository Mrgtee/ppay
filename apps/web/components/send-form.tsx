"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  encodeAbiParameters,
  keccak256,
  toHex,
  type Hex,
  type Address,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import QRCode from "qrcode";
import { makeFragment } from "../lib/link-crypto";
import { parsePaymentCsv } from "../lib/csv";
import {
  amountUnits,
  batchState,
  client,
  decryptAmount,
  errorText,
  ESCROW,
  getSdk,
  getWallet,
  money,
  requireEscrow,
  TOKEN,
  tokenAbi,
  verifyResult,
  waitForTx,
} from "../lib/network";
import { escrowAbi } from "../lib/escrow-abi";
import { useWallet } from "./use-wallet";
import { SettlementFeed } from "./settlement-feed";
import { DeploymentNotice, Notice, TxLink, WalletButton } from "./ui";
type Row = { label: string; amount: string };
type LinkInfo = {
  id: Hex;
  authority: Address;
  fragment: string;
  code?: string;
  label: string;
  amount: bigint;
};
type Pending = { batch: Hex; links: LinkInfo[] };
const blank = () => ({ label: "", amount: "" });
function randomSalt(): Hex {
  return toHex(crypto.getRandomValues(new Uint8Array(32)));
}
export default function SendForm() {
  const wallet = useWallet();
  const [multiple, setMultiple] = useState(false),
    [rows, setRows] = useState<Row[]>([blank()]);
  const [expirySeconds, setExpirySeconds] = useState("604800");
  const [protectedLink, setProtectedLink] = useState(false),
    [note, setNote] = useState("");
  const [equalAmount, setEqualAmount] = useState("");
  const [busy, setBusy] = useState(false),
    [review, setReview] = useState(false);
  const [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [tx, setTx] = useState<Hex>(),
    [pending, setPending] = useState<Pending>(),
    [links, setLinks] = useState<LinkInfo[]>([]);
  const [balance, setBalance] = useState<bigint>(),
    [qr, setQr] = useState<{ id: Hex; url: string }>();
  useEffect(() => {
    setBalance(undefined);
  }, [wallet.address]);
  const total = useMemo(() => {
    try {
      return rows.reduce((s, r) => s + amountUnits(r.amount), 0n);
    } catch {
      return undefined;
    }
  }, [rows]);
  const update = (i: number, k: keyof Row, v: string) => {
    setRows((r) =>
      r.map((row, index) => (index === i ? { ...row, [k]: v } : row)),
    );
    setReview(false);
  };
  const mode = (m: boolean) => {
    setMultiple(m);
    setRows(m ? [blank(), blank()] : [blank()]);
    setReview(false);
    setError("");
  };
  async function reveal() {
    if (!wallet.address) return;
    setBusy(true);
    setError("");
    try {
      const wc = await getWallet(wallet.address);
      const handle = await client.readContract({
        address: TOKEN,
        abi: tokenAbi,
        functionName: "confidentialBalanceOf",
        args: [wallet.address],
      });
      const value = await decryptAmount(wc, handle, TOKEN);
      if (wallet.isCurrent()) setBalance(value);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function importCsv(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      if (file.size > 100000) throw Error("Use a CSV file below 100 KB.");
      setRows(parsePaymentCsv(await file.text()));
      setMultiple(true);
      setReview(false);
    } catch (e) {
      setError(errorText(e));
    }
  }
  function fillEqual() {
    try {
      amountUnits(equalAmount);
      setRows((r) => r.map((row) => ({ ...row, amount: equalAmount })));
      setReview(false);
      setError("");
    } catch (e) {
      setError(errorText(e));
    }
  }
  function prepare() {
    setError("");
    try {
      rows.map((r) => amountUnits(r.amount));
      setReview(true);
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function finalize(p: Pending) {
    if (!wallet.address) return;
    const address = requireEscrow(),
      wc = await getWallet(wallet.address);
    const state = await batchState(p.batch);
    if (state[3] === 2) {
      setLinks(p.links);
      setPending(undefined);
      setMessage("Your payments are funded. Share each link privately.");
      return;
    }
    if (state[3] !== 1)
      throw Error("This batch is not awaiting verification. Check Activity.");
    setMessage("Checking the encrypted funding result…");
    const result = await verifyResult(wc, state[5]);
    setMessage("Confirm funding verification in your wallet.");
    const hash = await wc.writeContract({
      account: wallet.address,
      chain: wc.chain,
      address,
      abi: escrowAbi,
      functionName: "finalizeFunding",
      args: [p.batch, result.value, result.proof],
    });
    setTx(hash);
    await waitForTx(hash);
    const after = await batchState(p.batch);
    if (after[3] === 2) {
      setLinks(p.links);
      setPending(undefined);
      setMessage("Your payments are funded. Share each link privately.");
    } else {
      setPending(undefined);
      setMessage("");
      setError(
        "Funding was not confirmed. No links were released. Recover any actual deposit from Activity.",
      );
    }
  }
  async function fund() {
    if (!wallet.address || busy || pending) return;
    setBusy(true);
    setError("");
    setMessage("");
    setLinks([]);
    try {
      const address = requireEscrow(),
        wc = await getWallet(wallet.address);
      const amounts = rows.map((r) => amountUnits(r.amount));
      const sum = amounts.reduce((a, b) => a + b, 0n);
      if (balance !== undefined && balance < sum)
        throw Error(
          "Your revealed confidential balance is not enough. Add test cUSDC in Wallet.",
        );
      const salt = randomSalt();
      const batch = keccak256(
        encodeAbiParameters(
          [{ type: "address" }, { type: "bytes32" }],
          [wallet.address, salt],
        ),
      );
      const newLinks = await Promise.all(
        rows.map(async (row, i) => {
          const key = generatePrivateKey();
          const id = keccak256(
            encodeAbiParameters(
              [{ type: "bytes32" }, { type: "uint256" }],
              [batch, BigInt(i)],
            ),
          );
          return {
            id,
            authority: privateKeyToAccount(key).address,
            ...(await makeFragment(key, id, note, protectedLink)),
            label: row.label || "Payment " + (i + 1),
            amount: amounts[i],
          };
        }),
      );
      const operator = await client.readContract({
        address: TOKEN,
        abi: tokenAbi,
        functionName: "isOperator",
        args: [wallet.address, address],
      });
      if (!operator) {
        setMessage("Approve Ppay as a token operator for 15 minutes.");
        const op = await wc.writeContract({
          account: wallet.address,
          chain: wc.chain,
          address: TOKEN,
          abi: tokenAbi,
          functionName: "setOperator",
          args: [address, Math.floor(Date.now() / 1000) + 900],
        });
        await waitForTx(op);
      }
      setMessage("Encrypting the payment amounts in your browser…");
      const sdk = await getSdk(wc);
      try {
        const encrypted = await sdk.encrypt({
          values: amounts.map((value) => ({ value, type: "euint64" as const })),
          contractAddress: address,
          userAddress: wallet.address,
        });
        const expiry =
          (await client.getBlock()).timestamp + BigInt(expirySeconds);
        setMessage("Confirm the confidential batch in your wallet.");
        const hash = await wc.writeContract({
          account: wallet.address,
          chain: wc.chain,
          address,
          abi: escrowAbi,
          functionName: "createBatch",
          args: [
            salt,
            newLinks.map((l) => l.authority),
            expiry,
            [...encrypted.encryptedValues],
            encrypted.inputProof,
          ],
        });
        setTx(hash);
        const p = { batch, links: newLinks };
        setPending(p);
        setMessage("Waiting for the funding transaction…");
        await waitForTx(hash);
        await finalize(p);
      } finally {
        sdk.terminate();
      }
    } catch (e) {
      setError(errorText(e));
      setMessage("");
    } finally {
      setBusy(false);
    }
  }
  async function resume() {
    if (!pending) return;
    setBusy(true);
    setError("");
    try {
      await finalize(pending);
    } catch (e) {
      setError(errorText(e));
      setMessage("");
    } finally {
      setBusy(false);
    }
  }
  function linkUrl(link: LinkInfo) {
    return window.location.origin + "/claim/" + link.id + "#" + link.fragment;
  }
  async function copy(link: LinkInfo) {
    try {
      await navigator.clipboard.writeText(linkUrl(link));
      setMessage(
        "Payment link copied. Share it only with the intended recipient.",
      );
    } catch {
      setError("Clipboard access was blocked. Use the QR code instead.");
    }
  }
  async function copyCode(link: LinkInfo) {
    if (!link.code) return;
    try {
      await navigator.clipboard.writeText(link.code);
      setMessage(
        "Unlock code copied. Send it through a separate private channel.",
      );
    } catch {
      setError("Clipboard access is blocked.");
    }
  }
  async function showQr(link: LinkInfo) {
    try {
      setQr({
        id: link.id,
        url: await QRCode.toDataURL(linkUrl(link), { margin: 2, width: 240 }),
      });
    } catch {
      setError("Could not create the QR code.");
    }
  }
  const disabled = busy || !!pending || links.length > 0;
  return (
    <section className="workspace">
      <div className="page-head">
        <div>
          <span className="eyebrow">Payment links</span>
          <h1>Send a payment</h1>
          <p>
            Pay one person or a whole team. Each link has its own encrypted
            amount and can be shared without collecting wallet addresses.
          </p>
        </div>
        <WalletButton busy={wallet.connecting || busy} />
      </div>
      <DeploymentNotice />
      <Notice message={wallet.error} kind="error" />
      <div className="grid">
        <section className="panel">
          <div className="tabs" aria-label="Payment type">
            <button
              aria-pressed={!multiple}
              disabled={disabled}
              onClick={() => mode(false)}
            >
              Single payment
            </button>
            <button
              aria-pressed={multiple}
              disabled={disabled}
              onClick={() => mode(true)}
            >
              Multiple payments
            </button>
          </div>
          {!multiple ? (
            <div className="field">
              <label htmlFor="amount">Amount</label>
              <div className="amount-entry">
                <input
                  id="amount"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={rows[0].amount}
                  disabled={disabled}
                  onChange={(e) => update(0, "amount", e.target.value)}
                />
                <span>cUSDC</span>
              </div>
            </div>
          ) : (
            <>
              <div className="field-label">Recipients · up to 10 links</div>
              {rows.map((row, i) => (
                <div className="row" key={i}>
                  <div className="field">
                    <label htmlFor={"label" + i}>Label {i + 1}</label>
                    <input
                      id={"label" + i}
                      value={row.label}
                      maxLength={50}
                      placeholder="Optional"
                      disabled={disabled}
                      onChange={(e) => update(i, "label", e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={"amount" + i}>cUSDC</label>
                    <input
                      id={"amount" + i}
                      value={row.amount}
                      inputMode="decimal"
                      placeholder="0.00"
                      disabled={disabled}
                      onChange={(e) => update(i, "amount", e.target.value)}
                    />
                  </div>
                  <button
                    className="icon-button"
                    aria-label={"Remove payment " + (i + 1)}
                    disabled={disabled || rows.length <= 2}
                    onClick={() => {
                      setRows((r) => r.filter((_, j) => i !== j));
                      setReview(false);
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                className="button secondary"
                disabled={disabled || rows.length >= 10}
                onClick={() => {
                  setRows((r) => [...r, blank()]);
                  setReview(false);
                }}
              >
                ＋ Add payment
              </button>
            </>
          )}
          <div className="field" style={{ marginTop: 20 }}>
            <label htmlFor="expiry">Link expires after</label>
            <select
              id="expiry"
              value={expirySeconds}
              disabled={disabled}
              onChange={(e) => {
                setExpirySeconds(e.target.value);
                setReview(false);
              }}
            >
              <option value="300">5 minutes (test only)</option>
              <option value="86400">1 day</option>
              <option value="604800">7 days</option>
              <option value="2592000">30 days</option>
            </select>
          </div>
          {multiple && (
            <div className="batch-tools">
              <div className="field">
                <label htmlFor="csv">Import CSV (label,amount)</label>
                <input
                  id="csv"
                  type="file"
                  accept=".csv,text/csv"
                  disabled={disabled}
                  onChange={(e) => {
                    void importCsv(e.target.files?.[0]);
                    e.currentTarget.value = "";
                  }}
                />
              </div>
              <div className="actions">
                <input
                  aria-label="Equal amount"
                  inputMode="decimal"
                  value={equalAmount}
                  placeholder="Equal amount"
                  disabled={disabled}
                  onChange={(e) => setEqualAmount(e.target.value)}
                  className="equal-amount"
                />
                <button
                  className="button secondary"
                  disabled={disabled}
                  onClick={fillEqual}
                >
                  Apply to all
                </button>
              </div>
            </div>
          )}
          <div className="field" style={{ marginTop: 18 }}>
            <label htmlFor="payment-note">
              Private note (optional{multiple ? ", sent with each link" : ""})
            </label>
            <input
              id="payment-note"
              maxLength={280}
              value={note}
              disabled={disabled}
              placeholder="Add a message for the recipient"
              onChange={(e) => {
                setNote(e.target.value);
                setReview(false);
              }}
            />
          </div>
          <label className="check-control">
            <input
              type="checkbox"
              checked={protectedLink}
              disabled={disabled}
              onChange={(e) => {
                setProtectedLink(e.target.checked);
                setReview(false);
              }}
            />
            <span>
              <strong>Protect links with a separate unlock code</strong>
              <small>
                Share the link and code through separate private channels.
              </small>
            </span>
          </label>
          <p className="small muted">
            Each link can be claimed once. Save your links before closing this
            tab. You can recover unclaimed funds in Activity after they expire.
          </p>
          <button
            className="button primary full"
            disabled={disabled || !ESCROW}
            onClick={prepare}
          >
            Review payment{multiple ? "s" : ""} →
          </button>
          {review && (
            <div className="notice">
              <strong>Confirm your payment</strong>
              <p>
                You will fund {rows.length}{" "}
                {rows.length === 1 ? "link" : "links"} for{" "}
                {total === undefined ? "—" : money(total)} cUSDC. Wallet network
                fees are separate. Ppay may ask for a temporary operator
                approval, funding and proof verification. The amounts are
                encrypted before funding; the public proof only confirms whether
                funding succeeded.
              </p>
              <button
                className="button primary full"
                disabled={!wallet.address || disabled}
                onClick={fund}
              >
                Fund and verify
              </button>
            </div>
          )}
          {pending && (
            <button
              className="button secondary full"
              disabled={busy}
              onClick={resume}
            >
              Resume funding verification
            </button>
          )}
          <Notice message={error} kind="error" />
          <Notice
            message={message}
            kind={links.length ? "success" : "pending"}
          />
          <TxLink hash={tx} />
          {links.length > 0 && (
            <>
              <h3>Your payment links</h3>
              <p className="small">
                Standard links can be claimed by anyone holding them. Protected
                links also require an unlock code. Links are not saved by Ppay.
              </p>
              {links.map((l) => (
                <div key={l.id} className="link-card">
                  <div>
                    <strong>{l.label}</strong>
                    <span>{money(l.amount)} cUSDC</span>
                  </div>
                  <div className="actions">
                    <button
                      className="button secondary"
                      onClick={() => copy(l)}
                    >
                      Copy link
                    </button>
                    <button
                      className="button secondary"
                      onClick={() => showQr(l)}
                    >
                      QR
                    </button>
                    {l.code && (
                      <button
                        className="button secondary"
                        onClick={() => copyCode(l)}
                      >
                        Copy unlock code
                      </button>
                    )}
                  </div>
                  {qr?.id === l.id && (
                    <img
                      src={qr.url}
                      alt="Payment link QR code. Treat as a private credential."
                      className="qr"
                    />
                  )}
                </div>
              ))}
              <button
                className="button secondary full"
                onClick={() => {
                  setLinks([]);
                  setRows(multiple ? [blank(), blank()] : [blank()]);
                  setReview(false);
                  setQr(undefined);
                  setBalance(undefined);
                  setMessage("");
                  setNote("");
                  setProtectedLink(false);
                }}
              >
                Start another payment
              </button>
            </>
          )}
        </section>
        <aside className="panel">
          <div className="summary">
            <span>Payment total</span>
            <strong>{total === undefined ? "—" : money(total)}</strong>
            <span>
              cUSDC · {rows.length} {rows.length === 1 ? "link" : "links"}
            </span>
          </div>
          <div className="details">
            <div className="detail">
              <span>Network</span>
              <strong>BNB Chain testnet</strong>
            </div>
            <div className="detail">
              <span>Amount visibility</span>
              <strong>Encrypted before funding</strong>
            </div>
            <div className="detail">
              <span>Expiry</span>
              <strong>
                {expirySeconds === "300"
                  ? "5 minutes"
                  : Number(expirySeconds) / 86400 + " days"}
              </strong>
            </div>
            <div className="detail">
              <span>Available cUSDC</span>
              <strong>
                {balance === undefined ? "Hidden" : money(balance)}
              </strong>
            </div>
          </div>
          <button
            className="button secondary full"
            disabled={!wallet.address || busy}
            onClick={() =>
              balance === undefined ? reveal() : setBalance(undefined)
            }
          >
            {balance === undefined ? "Reveal my balance" : "Hide balance"}
          </button>
          <Link
            className="button secondary full"
            href="/wallet"
            style={{ marginTop: 10 }}
          >
            Get test funds
          </Link>
          <p className="small muted" style={{ marginTop: 16 }}>
            Funding verification publishes one success or failure result, not
            the amounts. Wallet addresses and transaction metadata are public.
          </p>
          <SettlementFeed compact />
        </aside>
      </div>
    </section>
  );
}
