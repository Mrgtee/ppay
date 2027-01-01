import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { SiteHeader } from "../components/site-header";
import "@rainbow-me/rainbowkit/styles.css";
import { WalletProviders } from "../components/wallet-providers";
import "./globals.css";
import "./experience.css";
export const metadata: Metadata = {
  title: { default: "Ppay | Pay anyone privately", template: "%s | Ppay" },
  description:
    "Send confidential stablecoin payments or collect funds toward a shared target on BNB Smart Chain testnet.",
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
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <SiteHeader />
        <WalletProviders>
          <main id="main-content">{children}</main>
        </WalletProviders>
        <footer className="site-footer">
          <div>
            <img src="/brand/logo.svg" alt="Ppay" className="footer-logo" />
            <p>Send and collect privately</p>
          </div>
          <div>
            <span className="footer-label">Powered by Zama · BNB Chain</span>
            <p>
              BNB Smart Chain testnet only. Test funds have no monetary value.
            </p>
          </div>
          <nav className="footer-links" aria-label="Project links">
            <Link href="/docs">Documentation</Link>
            <Link href="/help">Privacy &amp; help</Link>
            <a
              href="https://youtu.be/5LOUTOlXbMY"
              target="_blank"
              rel="noreferrer"
            >
              Walkthrough
            </a>
            <a href="https://x.com/ppaybnb" target="_blank" rel="noreferrer">
              Follow on X
            </a>
          </nav>
        </footer>
      </body>
    </html>
  );
}
