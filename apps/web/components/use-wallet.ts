"use client";
import { useAccount } from "wagmi";
import { getAccount } from "wagmi/actions";
import { walletConfig } from "../lib/wallet-config";
import { bscTestnet } from "wagmi/chains";

export function useWallet() {
  const { address, chainId, isConnected, isConnecting, isReconnecting } =
    useAccount();
  return {
    // Transactions and decryption permits are only available on BSC testnet.
    address: isConnected && chainId === bscTestnet.id ? address : undefined,
    connecting: isConnecting || isReconnecting,
    error: "",
    // A decryption can finish after the user changes accounts or networks.
    isCurrent: () => {
      const current = getAccount(walletConfig);
      return (
        !!address &&
        current.isConnected &&
        current.chainId === bscTestnet.id &&
        current.address?.toLowerCase() === address.toLowerCase()
      );
    },
  };
}
