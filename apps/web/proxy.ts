import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const nonce = randomBytes(24).toString("base64");
  const dev = process.env.NODE_ENV !== "production";
  const rpc = process.env.NEXT_PUBLIC_BSC_RPC;
  const rpcOrigin = rpc ? new URL(rpc).origin : "";
  const logRpc = process.env.NEXT_PUBLIC_BSC_LOG_RPC;
  const logOrigin = logRpc ? new URL(logRpc).origin : "";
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
    "img-src 'self' data: blob:",
    "connect-src 'self' data: https://bsc-testnet.bnbchain.org https://bsc-testnet-rpc.publicnode.com https://relayer.testnet.zama.org https://zama-mpc-testnet-public-efd88e2b.s3.eu-west-1.amazonaws.com https://ethereum-sepolia-rpc.publicnode.com https://raw.githubusercontent.com " +
      rpcOrigin +
      " " +
      logOrigin +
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
  matcher: ["/", "/send", "/wallet", "/activity", "/help", "/claim/:path*"],
};
