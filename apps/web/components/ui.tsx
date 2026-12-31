"use client";
import type { Address, Hex } from "viem";
import { explorer, ESCROW } from "../lib/network";
export function WalletButton({
  address,
  connect,
  busy,
}: {
  address?: Address;
  connect: () => void;
  busy: boolean;
}) {
  return (
    <button
      className="button secondary"
      type="button"
      onClick={connect}
      disabled={busy}
    >
      <span className={address ? "status-dot" : ""} />
      {busy
        ? "Connecting…"
        : address
          ? address.slice(0, 6) + "…" + address.slice(-4)
          : "Connect wallet"}
    </button>
  );
}
export function Notice({
  message,
  kind = "pending",
}: {
  message: string;
  kind?: "pending" | "success" | "error";
}) {
  return message ? (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={"notice " + kind}
    >
      {message}
    </div>
  ) : null;
}
export function TxLink({ hash }: { hash?: Hex }) {
  return hash ? (
    <p className="small">
      <a
        className="text-link"
        href={explorer(hash)}
        target="_blank"
        rel="noreferrer"
      >
        View transaction on BscScan ↗
      </a>
    </p>
  ) : null;
}
export function DeploymentNotice() {
  return !ESCROW ? (
    <Notice message="The testnet escrow is not configured on this deployment. No payment can be sent yet." />
  ) : null;
}
