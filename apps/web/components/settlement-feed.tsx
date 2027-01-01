"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { SettlementFeed } from "../lib/public-settlements";

const short = (id: string) => id.slice(0, 10) + "\u2026" + id.slice(-6);

export function SettlementFeed({ compact = false }: { compact?: boolean }) {
  const [feed, setFeed] = useState<SettlementFeed>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let loading = false;
    async function refresh() {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const response = await fetch("/api/settlements", {
          signal: controller.signal,
        });
        if (!response.ok) throw Error("Settlement feed unavailable");
        const result: SettlementFeed = await response.json();
        if (active) {
          setFeed(result);
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      } finally {
        loading = false;
      }
    }
    void refresh();
    const interval = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const source = failed
    ? "Connection interrupted"
    : feed?.source === "recent"
      ? "Recent testnet activity"
      : feed?.source === "recorded"
        ? "Earlier verified testnet activity"
        : feed?.source === "empty"
          ? "No recent completed transfers"
          : feed?.source === "unavailable"
            ? "Network temporarily unavailable"
            : "Checking the chain";

  return (
    <section
      className={"settlement-feed" + (compact ? " settlement-compact" : "")}
      aria-label="Public settlement activity"
    >
      <div className="settlement-head">
        <div>
          <span className="proof-kicker">BNB SMART CHAIN / TESTNET</span>
          <h2>
            {compact
              ? "Public verification"
              : "Private payments, visible settlement"}
          </h2>
        </div>
        <div className="feed-status" role="status">
          <span
            className={
              "feed-dot" +
              (feed?.entries.length && !failed ? " feed-dot-ready" : "")
            }
          />
          {source}
        </div>
      </div>
      {!compact && (
        <p className="settlement-copy">
          Public evidence from the escrow contract. The amount stays encrypted;
          each completed transfer can be checked onchain.
        </p>
      )}
      {feed?.entries.length ? (
        <ul className="settlement-list">
          {feed.entries.slice(0, compact ? 2 : 4).map((entry) => (
            <li key={entry.transactionHash + entry.paymentId}>
              <div className="settlement-state">
                <span className="status-dot" /> Transfer verified
              </div>
              <span
                className="settlement-mask"
                aria-label="Confidential amount"
              >
                •••• cUSDC
              </span>
              <code className="settlement-block">
                Block {Number(entry.block).toLocaleString("en-US")}
              </code>
              <Link
                href={"/activity?payment=" + entry.paymentId}
                className="settlement-link"
              >
                {short(entry.paymentId)} <span aria-hidden="true">↗</span>
              </Link>
              <a
                href={"https://testnet.bscscan.com/tx/" + entry.transactionHash}
                target="_blank"
                rel="noreferrer"
                className="settlement-explorer"
              >
                Explorer ↗
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="settlement-empty">
          {failed || feed?.source === "unavailable"
            ? "Could not check the network. The contract source is still available below."
            : feed
              ? "No completed transfers were found in the recent block window."
              : "Reading public settlement events..."}
        </div>
      )}
      <div className="settlement-foot">
        <span>
          {feed?.latestBlock
            ? "Chain head: " +
              Number(feed.latestBlock).toLocaleString("en-US") +
              " · "
            : ""}
          {failed ? "Last available result" : "Refreshes each minute"} · Test
          tokens only
        </span>
        <a
          href="https://repo.sourcify.dev/97/0x8E2eBBD406127B76FfE61bb2624a2d536a5697FE"
          target="_blank"
          rel="noreferrer"
        >
          Verified contract ↗
        </a>
      </div>
    </section>
  );
}
