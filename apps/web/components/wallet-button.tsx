"use client";

import { useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { errorText } from "../lib/network";
import { walletConnectEnabled } from "../lib/wallet-config";

type Props = { busy?: boolean };
const shortened = (address: string) =>
  address.slice(0, 6) + "…" + address.slice(-4);

function RainbowWalletButton({ busy }: Props) {
  return (
    <ConnectButton.Custom>
      {({
        account,
        chain,
        mounted,
        openAccountModal,
        openChainModal,
        openConnectModal,
      }) => {
        const connected = mounted && account && chain;
        const wrongChain =
          connected && (chain.unsupported || chain.id !== bscTestnet.id);
        return (
          <button
            className="button secondary"
            type="button"
            disabled={busy || !mounted}
            onClick={
              !connected
                ? openConnectModal
                : wrongChain
                  ? openChainModal
                  : openAccountModal
            }
          >
            {connected && !wrongChain && <span className="status-dot" />}
            {!mounted
              ? "Loading wallet…"
              : !connected
                ? "Connect wallet"
                : wrongChain
                  ? "Switch to BSC testnet"
                  : shortened(account.address)}
          </button>
        );
      }}
    </ConnectButton.Custom>
  );
}

// Installed-wallet fallback when the mobile relay is not configured.
function BrowserWalletButton({ busy }: Props) {
  const account = useAccount();
  const { connectors, connectAsync, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const wrongChain = account.isConnected && account.chainId !== bscTestnet.id;
  return (
    <div className="wallet-picker">
      <button
        className="button secondary"
        type="button"
        disabled={busy || isPending}
        aria-expanded={open}
        onClick={async () => {
          setError("");
          if (wrongChain) {
            try {
              await switchChainAsync({ chainId: bscTestnet.id });
            } catch (e) {
              setError(errorText(e));
            }
          } else setOpen(!open);
        }}
      >
        {account.isConnected && !wrongChain && <span className="status-dot" />}
        {wrongChain
          ? "Switch to BSC testnet"
          : account.address
            ? shortened(account.address)
            : "Connect wallet"}
      </button>
      {open && (
        <div className="wallet-menu" role="dialog" aria-label="Choose a wallet">
          <div className="wallet-menu-head">
            <strong>Choose a wallet</strong>
            <button
              type="button"
              className="icon-button"
              aria-label="Close wallet picker"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>
          {account.isConnected && (
            <button
              type="button"
              className="button secondary full"
              onClick={() => {
                disconnect();
                setOpen(false);
              }}
            >
              Disconnect wallet
            </button>
          )}
          {connectors.map((connector) => (
            <button
              key={connector.uid}
              type="button"
              className="button secondary full"
              disabled={isPending}
              onClick={async () => {
                try {
                  setError("");
                  await connectAsync({ connector, chainId: bscTestnet.id });
                  setOpen(false);
                } catch (e) {
                  setError(errorText(e));
                }
              }}
            >
              {connector.name === "Injected"
                ? "Browser wallet"
                : connector.name}
            </button>
          ))}
          <p className="small muted">
            Mobile QR connection requires a configured WalletConnect project ID.
          </p>
        </div>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function WalletButton(props: Props) {
  return walletConnectEnabled ? (
    <RainbowWalletButton {...props} />
  ) : (
    <BrowserWalletButton {...props} />
  );
}
