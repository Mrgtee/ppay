"use client";
import { useCallback, useEffect, useState } from "react";
import { getAddress, type Address } from "viem";
import { connectWallet, errorText, walletProvider } from "../lib/network";

export function useWallet() {
  const [address, setAddress] = useState<Address>();
  const [error, setError] = useState("");
  const [connecting, setConnecting] = useState(false);
  useEffect(() => {
    const provider = walletProvider();
    if (!provider) return;
    let active = true;
    provider
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        if (active && accounts[0]) setAddress(getAddress(accounts[0]));
      })
      .catch(() => {});
    const changed = (accounts: string[]) =>
      setAddress(accounts[0] ? getAddress(accounts[0]) : undefined);
    provider.on?.("accountsChanged", changed);
    return () => {
      active = false;
      provider.removeListener?.("accountsChanged", changed);
    };
  }, []);
  const connect = useCallback(async () => {
    setConnecting(true);
    setError("");
    try {
      setAddress(await connectWallet());
    } catch (e) {
      setError(errorText(e));
    } finally {
      setConnecting(false);
    }
  }, []);
  return { address, connect, connecting, error };
}
