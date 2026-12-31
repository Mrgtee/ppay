"use client";

import { useState, type ReactNode } from "react";
import {
  RainbowKitProvider,
  lightTheme,
  darkTheme,
} from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { useTheme } from "./theme-provider";
import { walletConfig, walletConnectEnabled } from "../lib/wallet-config";

export function WalletProviders({ children }: { children: ReactNode }) {
  const { resolved } = useTheme();
  const [queryClient] = useState(() => new QueryClient());
  return (
    <WagmiProvider config={walletConfig} reconnectOnMount={false}>
      <QueryClientProvider client={queryClient}>
        {walletConnectEnabled ? (
          <RainbowKitProvider
            initialChain={bscTestnet.id}
            modalSize="compact"
            theme={(resolved === "dark" ? darkTheme : lightTheme)({
              accentColor: "#603beb",
              accentColorForeground: "white",
              borderRadius: "medium",
              fontStack: "system",
            })}
          >
            {children}
          </RainbowKitProvider>
        ) : (
          children
        )}
      </QueryClientProvider>
    </WagmiProvider>
  );
}
