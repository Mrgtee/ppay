"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toHex, type Hex } from "viem";
import { useWallet } from "./use-wallet";
import { Notice, TxLink, WalletButton } from "./ui";
import {
  amountUnits,
  client,
  errorText,
  getWallet,
  money,
  waitForTx,
} from "../lib/network";
import {
  COLLECT,
  collectionState,
  collectionStatuses,
  encryptCollectionValue,
  findCollections,
  isCollectionId,
} from "../lib/collect-network";
import { collectAbi } from "../lib/collect-abi";

type Entry = { id: Hex; state: Awaited<ReturnType<typeof collectionState>> };
export default function CollectHome() {
  const wallet = useWallet();
  return <CollectWorkspace key={wallet.address ?? "disconnected"} />;
}

function CollectWorkspace() {
  const wallet = useWallet();
  const router = useRouter();
  const [target, setTarget] = useState("");
  const [duration, setDuration] = useState("86400");
  const [lookup, setLookup] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [tx, setTx] = useState<Hex>();
  const [pendingId, setPendingId] = useState<Hex>();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [cursor, setCursor] = useState<bigint>();
  const [scanned, setScanned] = useState(false);
  const storageKey = wallet.address
    ? "ppay-collect-pending:" + wallet.address.toLowerCase()
    : "";
  useEffect(() => {
    if (!storageKey) return;
    try {
      const p = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (p && isCollectionId(p.id) && isCollectionId(p.hash)) {
        setPendingId(p.id);
        setTx(p.hash);
      }
    } catch {
      /* An invalid local record cannot change onchain state. */
    }
  }, [storageKey]);

  async function load(older = false) {
    if (!wallet.address) return;
    setBusy(true);
    setError("");
    try {
      const result = await findCollections(
        wallet.address,
        older ? cursor : undefined,
      );
      const found = await Promise.all(
        result.ids.map(async (id) => ({
          id,
          state: await collectionState(id),
        })),
      );
      if (!wallet.isCurrent()) return;
      setEntries((previous) => [
        ...new Map(
          [...(older ? previous : []), ...found].map((x) => [x.id, x]),
        ).values(),
      ]);
      setCursor(result.next);
      setScanned(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function prepare() {
    setError("");
    setMessage("");
    try {
      amountUnits(target);
      setReview(true);
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function resume() {
    if (!tx || !pendingId) return;
    setBusy(true);
    setError("");
    try {
      const receipt = await client.waitForTransactionReceipt({
        hash: tx,
        timeout: 30000,
      });
      if (receipt.status === "success") {
        try {
          localStorage.removeItem(storageKey);
        } catch {}
        router.push("/collect/" + pendingId);
      } else {
        try {
          localStorage.removeItem(storageKey);
        } catch {}
        setPendingId(undefined);
        setTx(undefined);
        throw Error(
          "The creation reverted. You can create another collection.",
        );
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function create() {
    if (!wallet.address || !review || pendingId || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const wc = await getWallet(wallet.address);
      const value = amountUnits(target);
      const salt = toHex(crypto.getRandomValues(new Uint8Array(32)));
      const id = await client.readContract({
        address: COLLECT,
        abi: collectAbi,
        functionName: "collectionIdFor",
        args: [wallet.address, salt],
      });
      setMessage("Encrypting your target in this browser.");
      const encrypted = await encryptCollectionValue(wc, wallet.address, value);
      if (!wallet.isCurrent())
        throw Error("Your wallet changed. Reconnect before continuing.");
      const deadline = (await client.getBlock()).timestamp + BigInt(duration);
      setMessage("Confirm the collection in your wallet.");
      const hash = await wc.writeContract({
        account: wallet.address,
        chain: wc.chain,
        address: COLLECT,
        abi: collectAbi,
        functionName: "createCollection",
        args: [salt, deadline, ...encrypted],
      });
      setPendingId(id);
      setTx(hash);
      try {
        localStorage.setItem(storageKey, JSON.stringify({ id, hash }));
      } catch {
        /* The hash remains visible in this session. */
      }
      setMessage(
        "Waiting for confirmation. Keep the collection link or transaction hash.",
      );
      await waitForTx(hash);
      try {
        localStorage.removeItem(storageKey);
      } catch {}
      if (wallet.isCurrent()) router.push("/collect/" + id);
    } catch (e) {
      setError(errorText(e));
      setMessage("");
    } finally {
      setBusy(false);
    }
  }
  function openLookup() {
    const value = lookup.trim();
    const id =
      value.startsWith("https://") || value.startsWith("http://")
        ? (value.split("/").pop()?.split(/[?#]/)[0] ?? "")
        : value;
    if (!isCollectionId(id)) {
      setLookupError("Enter a full collection ID or collection link.");
      return;
    }
    router.push("/collect/" + id);
  }
  return (
    <section className="workspace collect-workspace">
      <div className="page-head">
        <div>
          <span className="eyebrow">Ppay Collect · BNB testnet</span>
          <h1>Collect together, privately</h1>
          <p>
            Set a confidential target, share one link and resolve the pool after
            the deadline.
          </p>
        </div>
        <WalletButton />
      </div>
      <div className="grid collect-grid">
        <div className="panel">
          <span className="eyebrow">01 / Create</span>
          <h2>Start a collection</h2>
          <p>
            Raise funds for a shared purchase, grant or security audit without
            publishing everyone's contribution.
          </p>
          <div className="field">
            <label htmlFor="collect-target">Funding target (cUSDC)</label>
            <input
              id="collect-target"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={target}
              disabled={busy || !!pendingId}
              onChange={(e) => {
                setTarget(e.target.value);
                setReview(false);
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="collect-deadline">Funding window</label>
            <select
              id="collect-deadline"
              value={duration}
              disabled={busy || !!pendingId}
              onChange={(e) => {
                setDuration(e.target.value);
                setReview(false);
              }}
            >
              <option value="300">5 minutes (testnet rehearsal)</option>
              <option value="3600">1 hour</option>
              <option value="86400">1 day</option>
              <option value="604800">7 days</option>
              <option value="2592000">30 days</option>
            </select>
          </div>
          <p className="small">
            Agree on the target with contributors before sharing your link. They
            cannot independently reveal your target. Your connected wallet
            receives the pool only if the encrypted target is met. The deadline
            and receiving wallet cannot be changed.
          </p>
          {review && (
            <div className="collect-review">
              <strong>{money(amountUnits(target))} cUSDC target</strong>
              <span>
                Only your wallet can reveal the target. Contributors choose
                their own amounts.
              </span>
              <button
                className="button primary"
                disabled={!wallet.address || busy || !!pendingId}
                onClick={create}
              >
                Create encrypted collection
              </button>
            </div>
          )}
          {!review && (
            <button
              className="button primary"
              disabled={busy || !!pendingId}
              onClick={prepare}
            >
              Review collection
            </button>
          )}
          {pendingId && (
            <div className="actions">
              <Link href={"/collect/" + pendingId} className="text-link">
                Open pending collection
              </Link>
              <button
                className="button secondary"
                onClick={resume}
                disabled={busy}
              >
                Check confirmation
              </button>
            </div>
          )}
          <Notice message={error} kind="error" />
          <Notice message={message} />
          <TxLink hash={tx} />
        </div>
        <div className="panel collect-explainer">
          <span className="eyebrow">PRIVATE BY DESIGN</span>
          <h2>One link. Many contributors.</h2>
          <div className="collect-diagram" aria-hidden="true">
            <div>
              <span>Participant A</span>
              <b>••••</b>
            </div>
            <div>
              <span>Participant B</span>
              <b>••••</b>
            </div>
            <div className="collect-pool">
              <span>Encrypted pool</span>
              <b>••••••</b>
            </div>
          </div>
          <ol className="collect-steps">
            <li>
              Contributors send confidential cUSDC from their own wallets.
            </li>
            <li>
              At the deadline, Zama checks the encrypted total against the
              encrypted target.
            </li>
            <li>
              If the target is met, the beneficiary withdraws. If not, each
              contributor recovers their own funds.
            </li>
          </ol>
          <p className="small">
            No live progress bar or public amounts. The outcome is public;
            addresses and transaction activity remain visible.
          </p>
          <Link className="text-link" href="/help">
            Read the privacy details ↗
          </Link>
        </div>
      </div>
      <div className="panel">
        <div className="page-head collect-list-head">
          <div>
            <span className="eyebrow">02 / Find</span>
            <h2>Your collections</h2>
            <p>
              Open a collection you created or contributed to. You can also
              inspect a public link without connecting a wallet.
            </p>
          </div>
          <button
            className="button secondary"
            disabled={!wallet.address || busy}
            onClick={() => load()}
          >
            Find collections
          </button>
        </div>
        <div className="collect-lookup">
          <div className="field">
            <label htmlFor="collection-lookup">Collection link or ID</label>
            <input
              id="collection-lookup"
              value={lookup}
              onChange={(e) => {
                setLookup(e.target.value);
                setLookupError("");
              }}
              placeholder="Paste a collection link or 0x… ID"
            />
          </div>
          <button className="button secondary" onClick={openLookup}>
            Open collection
          </button>
        </div>
        <Notice message={lookupError} kind="error" />
        {entries.map(({ id, state }) => (
          <Link key={id} href={"/collect/" + id} className="collect-list-row">
            <span>
              <strong>
                {state[0].toLowerCase() === wallet.address?.toLowerCase()
                  ? "Your collection"
                  : "Contributed"}
              </strong>
              <small>
                {id.slice(0, 12)}…{id.slice(-6)}
              </small>
            </span>
            <span>{collectionStatuses[state[2]]} ↗</span>
          </Link>
        ))}
        {scanned && !entries.length && (
          <p className="small">
            No collections found in these recent blocks. Use the link or search
            older blocks.
          </p>
        )}
        {cursor !== undefined && (
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => load(true)}
          >
            Load older collections
          </button>
        )}
      </div>
      <div className="panel collect-evidence">
        <span className="eyebrow">03 / Public proof</span>
        <h2>Inspect completed testnet collections</h2>
        <p>
          No wallet or decryption request is needed to verify their onchain
          outcome. These are real mock-token transactions.
        </p>
        <div className="collect-outcomes">
          <div>
            <span>TARGET REACHED</span>
            <strong>Verified pool payout</strong>
            <p>
              Two separate contributors. One encrypted aggregate released to the
              beneficiary.
            </p>
            <Link
              className="text-link"
              href="/collect/0x428419e739b96356f445de5df786dd9e5d42ba84e736408e8c3b7c3a5c48b041"
            >
              Inspect collection ↗
            </Link>
          </div>
          <div>
            <span>TARGET MISSED</span>
            <strong>Verified individual refunds</strong>
            <p>
              Two contributing wallets recovered their own credited amounts.
            </p>
            <Link
              className="text-link"
              href="/collect/0xb300253cfe2032d4b8f4fb514eddb043376aaa6fb4df4872df0dd79ec29aa181"
            >
              Inspect collection ↗
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
