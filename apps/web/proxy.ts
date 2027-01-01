import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const nonce = randomBytes(24).toString("base64");
  const dev = process.env.NODE_ENV !== "production";
  const rpc = process.env.NEXT_PUBLIC_BSC_RPC;
  const rpcOrigin = rpc ? new URL(rpc).origin : "";
  const logRpc = process.env.NEXT_PUBLIC_BSC_LOG_RPC;
  const logOrigin = logRpc ? new URL(logRpc).origin : "";
  const walletConnect = /^[a-f0-9]{32}$/i.test(
    process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "",
  );
  // WalletConnect relay, wallet discovery and origin-verification endpoints.
  // Only allow them when the app has a project ID; payment secrets stay local.
  const walletConnectOrigins = walletConnect
    ? " https://api.web3modal.org https://api.web3modal.com https://explorer-api.walletconnect.com https://explorer-api.walletconnect.org https://rpc.walletconnect.org https://rpc.walletconnect.com https://echo.walletconnect.com https://pulse.walletconnect.org https://verify.walletconnect.org https://verify.walletconnect.com https://relay.walletconnect.org https://relay.walletconnect.com wss://relay.walletconnect.org wss://relay.walletconnect.com https://enhanced-provider.rainbow.me"
    : "";
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'nonce-" +
      nonce +
      "' 'strict-dynamic' 'wasm-unsafe-eval'" +
      (dev ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "form-action 'self'",
    "worker-src 'self' blob:",
    "font-src 'self'",
    "img-src 'self' data: blob:" +
      (walletConnect
        ? " https://api.web3modal.org https://api.web3modal.com https://explorer-api.walletconnect.com"
        : ""),
    "frame-src 'self'" +
      (walletConnect
        ? " https://verify.walletconnect.org https://verify.walletconnect.com"
        : ""),
    "connect-src 'self' data: https://bsc-testnet.bnbchain.org https://bsc-testnet-rpc.publicnode.com https://relayer.testnet.zama.org https://zama-mpc-testnet-public-efd88e2b.s3.eu-west-1.amazonaws.com https://ethereum-sepolia-rpc.publicnode.com https://raw.githubusercontent.com " +
      rpcOrigin +
      " " +
      logOrigin +
      walletConnectOrigins +
      (dev ? " ws://localhost:* ws://127.0.0.1:*" : ""),
  ].join("; ");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", policy);
  requestHeaders.set("x-nonce", nonce);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}
export const config = {
  matcher: [
    "/",
    "/send",
    "/wallet",
    "/activity",
    "/help",
    "/claim/:path*",
    "/collect/:path*",
    "/docs/:path*",
  ],
};
