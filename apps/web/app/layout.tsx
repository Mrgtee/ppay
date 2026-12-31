import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { headers } from "next/headers";
import { ThemeProvider } from "../components/theme-provider";
import { SiteHeader } from "../components/site-header";
import "@rainbow-me/rainbowkit/styles.css";
import { WalletProviders } from "../components/wallet-providers";
import "./globals.css";
import "./experience.css";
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
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(() => { try { const saved = localStorage.getItem("ppay-theme"); const choice = ["system","light","dark"].includes(saved) ? saved : "system"; const theme = choice === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : choice; document.documentElement.dataset.theme = theme; document.documentElement.dataset.themePreference = choice; } catch {} })();`,
          }}
        />
      </head>
      <body>
        <ThemeProvider>
          <a href="#main-content" className="skip-link">
            Skip to content
          </a>
          <SiteHeader />
          <WalletProviders>
            <main id="main-content">{children}</main>
          </WalletProviders>
        </ThemeProvider>
        <footer className="site-footer">
          <div>
            <img
              src="/brand/logo.svg"
              alt="Ppay"
              className="footer-logo logo-light"
            />
            <img
              src="/brand/logo-white.svg"
              alt="Ppay"
              className="footer-logo logo-dark"
            />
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
