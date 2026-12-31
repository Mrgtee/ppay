import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import {
  injectedWallet,
  metaMaskWallet,
  rainbowWallet,
  rabbyWallet,
  trustWallet,
  walletConnectWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { bscTestnet } from "wagmi/chains";

const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim();
export const walletConnectEnabled =
  !!projectId && /^[a-f0-9]{32}$/i.test(projectId);
const rpc =
  process.env.NEXT_PUBLIC_BSC_RPC || "https://bsc-testnet.bnbchain.org";
const transport = { [bscTestnet.id]: http(rpc) };
const chains = [bscTestnet] as const;
const appOrigin =
  typeof window === "undefined"
    ? "https://ppay-blond.vercel.app"
    : window.location.origin;

// Without a dedicated project ID, installed wallets remain usable.
// Do not initialize the WalletConnect relay with a placeholder ID.
export const walletConfig = walletConnectEnabled
  ? getDefaultConfig({
      appName: "Ppay",
      appDescription: "Pay anyone privately on BNB Smart Chain testnet.",
      appUrl: appOrigin,
      appIcon: appOrigin + "/apple-touch-icon.png",
      projectId: projectId!,
      chains,
      transports: transport,
      ssr: true,
      wallets: [
        {
          groupName: "Recommended",
          wallets: [rainbowWallet, metaMaskWallet, rabbyWallet, trustWallet],
        },
        {
          groupName: "Other wallets",
          wallets: [walletConnectWallet, injectedWallet],
        },
      ],
    })
  : createConfig({
      chains,
      connectors: [injected()],
      transports: transport,
      ssr: true,
      multiInjectedProviderDiscovery: true,
    });
