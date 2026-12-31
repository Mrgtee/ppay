import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import "@rainbow-me/rainbowkit/styles.css";
import { WalletProviders } from "../components/wallet-providers";
import "./globals.css";
export const metadata: Metadata = {
  title: { default: "Ppay | Pay anyone. Privately.", template: "%s | Ppay" },
  description:
    "Send confidential testnet stablecoin payments through individual links.",
  icons: { icon: "/favicon.svg", apple: "/apple-touch-icon.png" },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="nav-wrap">
            <Link href="/" aria-label="Ppay home">
              <img src="/brand/logo.svg" className="logo" alt="Ppay" />
            </Link>
            <nav aria-label="Main navigation">
              <Link href="/send">Send</Link>
              <Link href="/activity">Activity</Link>
              <Link href="/wallet">Wallet</Link>
              <Link href="/help">Help</Link>
            </nav>
            <Link href="/send" className="nav-cta">
              Open app <span aria-hidden>↗</span>
            </Link>
          </div>
        </header>
        <WalletProviders>
          <main>{children}</main>
        </WalletProviders>
        <footer className="site-footer">
          <div>
            <img src="/brand/logo.svg" alt="Ppay" className="footer-logo" />
            <p>Pay anyone. Privately.</p>
          </div>
          <div>
            <span className="footer-label">Powered by Zama · BNB Chain</span>
            <p>
              BNB Smart Chain testnet only. Test funds have no monetary value.
            </p>
          </div>
          <Link href="/help">Privacy &amp; help</Link>
        </footer>
      </body>
    </html>
  );
}
