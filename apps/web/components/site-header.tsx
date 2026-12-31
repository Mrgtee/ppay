"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeSelect } from "./theme-provider";

const appLinks = [
  { href: "/send", label: "Send" },
  { href: "/activity", label: "Activity" },
  { href: "/wallet", label: "Wallet" },
  { href: "/help", label: "Help" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const landing = pathname === "/";
  const claim = pathname.startsWith("/claim/");
  return (
    <header
      className={"site-header " + (landing ? "marketing-header" : "app-header")}
    >
      <div className="nav-wrap">
        <Link href="/" aria-label="Ppay home" className="brand-link">
          <img src="/brand/logo.svg" className="logo logo-light" alt="Ppay" />
          <img
            src="/brand/logo-white.svg"
            className="logo logo-dark"
            alt="Ppay"
          />
        </Link>
        {landing ? (
          <nav aria-label="Main navigation" className="marketing-nav">
            <a href="#how-it-works">How it works</a>
            <a href="#privacy">Privacy</a>
          </nav>
        ) : (
          <nav aria-label="App navigation" className="app-nav">
            {appLinks.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        <div className="nav-actions">
          <ThemeSelect />
          {landing ? (
            <Link href="/send" className="nav-cta">
              Open app <span aria-hidden="true">↗</span>
            </Link>
          ) : !claim ? (
            <span className="network-tag">
              <span className="status-dot" /> Testnet
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
}
