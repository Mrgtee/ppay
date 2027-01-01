"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { docGroups, docHref, docs } from "../lib/docs-content";

const searchable = docs.flatMap((doc) =>
  doc.sections.map((section) => ({
    title: doc.title,
    section: section.title,
    href: docHref(doc.slug) + "#" + section.id,
    text: [
      doc.title,
      doc.description,
      section.title,
      JSON.stringify(section.blocks),
    ]
      .join(" ")
      .toLowerCase(),
  })),
);

export function DocsNavigation() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return searchable
      .filter((item) => words.every((word) => item.text.includes(word)))
      .slice(0, 10);
  }, [query]);
  useEffect(() => {
    setOpen(false);
    setQuery("");
  }, [pathname]);
  return (
    <aside className="docs-sidebar" aria-label="Documentation navigation">
      <button
        type="button"
        className="docs-mobile-toggle"
        onClick={() => setOpen((x) => !x)}
        aria-expanded={open}
        aria-controls="docs-navigation-panel"
      >
        <span>Documentation menu</span>
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      <div
        id="docs-navigation-panel"
        className={"docs-navigation-panel" + (open ? " is-open" : "")}
      >
        <div className="docs-sidebar-title">
          <span className="docs-sidebar-mark">
            <img src="/brand/mark.svg" alt="" />
          </span>
          <div>
            <strong>Ppay Docs</strong>
            <span>Testnet documentation</span>
          </div>
        </div>
        <div className="docs-search">
          <label htmlFor="docs-search">Search documentation</label>
          <div className="docs-search-field">
            <svg
              viewBox="0 0 20 20"
              width="18"
              height="18"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="8.5"
                cy="8.5"
                r="5.5"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="m13 13 4 4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <input
              id="docs-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search docs"
              type="search"
              autoComplete="off"
            />
          </div>
          {query.trim() && (
            <div className="docs-search-results">
              <p aria-live="polite">
                {results.length
                  ? results.length + " matching sections"
                  : "No matching sections"}
              </p>
              {results.map((result) => (
                <Link
                  href={result.href}
                  key={result.href}
                  onClick={() => {
                    setQuery("");
                    setOpen(false);
                  }}
                >
                  <span>{result.title}</span>
                  <strong>{result.section}</strong>
                </Link>
              ))}
            </div>
          )}
        </div>
        <nav aria-label="Documentation chapters" className="docs-chapters">
          {docGroups.map((group) => (
            <div className="docs-group" key={group}>
              <p>{group}</p>
              {docs
                .filter((doc) => doc.group === group)
                .map((doc) => (
                  <Link
                    key={doc.slug}
                    href={docHref(doc.slug)}
                    aria-current={
                      pathname === docHref(doc.slug) ? "page" : undefined
                    }
                    onClick={() => setOpen(false)}
                  >
                    {doc.title}
                  </Link>
                ))}
            </div>
          ))}
        </nav>
        <a
          className="docs-github"
          href="https://github.com/Mrgtee/ppay"
          target="_blank"
          rel="noreferrer"
        >
          View source on GitHub <span aria-hidden="true">↗</span>
        </a>
      </div>
    </aside>
  );
}
