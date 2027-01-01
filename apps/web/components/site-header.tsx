"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const appLinks = [
  { href: "/send", label: "Send" },
  { href: "/collect", label: "Collect" },
  { href: "/activity", label: "Activity" },
  { href: "/wallet", label: "Wallet" },
  { href: "/help", label: "Help" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const landing = pathname === "/";
  const documentation = pathname === "/docs" || pathname.startsWith("/docs/");
  const claim = pathname.startsWith("/claim/");
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let previous = Math.max(0, window.scrollY);
    let direction = 0;
    let distance = 0;
    let frame = 0;
    setHidden(false);

    function update() {
      frame = 0;
      const current = Math.max(0, window.scrollY);
      const delta = current - previous;
      previous = current;
      // The requested direction is deliberate: hide on upward travel, show
      // on downward travel. Keep navigation available at the very top.
      if (current <= 32) {
        distance = 0;
        setHidden(false);
        return;
      }
      if (Math.abs(delta) < 1) return;
      const nextDirection = Math.sign(delta);
      if (nextDirection !== direction) {
        direction = nextDirection;
        distance = 0;
      }
      distance += Math.abs(delta);
      if (distance >= 12) {
        setHidden(direction < 0);
        distance = 0;
      }
    }

    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [pathname]);
  return (
    <header
      className={
        "site-header " +
        (landing || documentation ? "marketing-header" : "app-header") +
        (hidden ? " header-hidden" : "")
      }
    >
      <div className="nav-wrap">
        <Link href="/" aria-label="Ppay home" className="brand-link">
          <img src="/brand/logo.svg" className="logo" alt="Ppay" />
        </Link>
        {landing ? (
          <nav aria-label="Main navigation" className="marketing-nav">
            <a href="#how-it-works">How it works</a>
            <a href="#privacy">Privacy</a>
            <a href="#proof">Public proof</a>
            <Link href="/docs">Docs</Link>
          </nav>
        ) : documentation ? (
          <nav
            aria-label="Documentation site navigation"
            className="marketing-nav"
          >
            <Link href="/">Home</Link>
            <Link href="/docs" aria-current="page">
              Docs
            </Link>
            <a
              href="https://github.com/Mrgtee/ppay"
              target="_blank"
              rel="noreferrer"
            >
              Source
            </a>
          </nav>
        ) : (
          <nav aria-label="App navigation" className="app-nav">
            {appLinks.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={
                  pathname === href ||
                  (href === "/collect" && pathname.startsWith("/collect/"))
                    ? "page"
                    : undefined
                }
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        <div className="nav-actions">
          {landing || documentation ? (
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
