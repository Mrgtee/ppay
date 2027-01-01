import Link from "next/link";
import {
  docs,
  docHref,
  type DocBlock,
  type DocPage,
} from "../lib/docs-content";

function Block({ block }: { block: DocBlock }) {
  switch (block.kind) {
    case "text":
      return <p>{block.text}</p>;
    case "steps":
      return (
        <ol className="docs-steps">
          {block.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ol>
      );
    case "list":
      return (
        <ul className="docs-bullets">
          {block.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
    case "note":
      return (
        <aside className={"docs-callout " + block.tone}>
          <strong>{block.title}</strong>
          <p>{block.text}</p>
        </aside>
      );
    case "code":
      return (
        <pre className="docs-code">
          <code>{block.text}</code>
        </pre>
      );
    case "flow":
      return (
        <ol className="docs-flow" aria-label="Protocol flow">
          {block.items.map((item, index) => (
            <li key={index}>
              <span className="docs-flow-number">0{index + 1}</span>
              <strong>{item.title}</strong>
              <span>{item.description}</span>
            </li>
          ))}
        </ol>
      );
    case "table":
      return (
        <div
          className="docs-table-scroll"
          tabIndex={0}
          role="region"
          aria-label={block.columns.join(" and ")}
        >
          <table>
            <thead>
              <tr>
                {block.columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) =>
                    j === 0 ? (
                      <th key={j} scope="row">
                        {cell}
                      </th>
                    ) : (
                      <td key={j}>{cell}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "links":
      return (
        <div className="docs-link-grid">
          {block.links.map((link) => {
            const child = (
              <>
                <div>
                  <strong>{link.title}</strong>
                  {link.description && <span>{link.description}</span>}
                </div>
                <span aria-hidden="true" className="docs-link-arrow">
                  {link.href.startsWith("/") ? "→" : "↗"}
                </span>
              </>
            );
            return link.href.startsWith("/") ? (
              <Link
                className="docs-link-card"
                key={link.href + link.title}
                href={link.href}
              >
                {child}
              </Link>
            ) : (
              <a
                className="docs-link-card"
                key={link.href + link.title}
                href={link.href}
                target="_blank"
                rel="noreferrer"
              >
                {child}
              </a>
            );
          })}
        </div>
      );
  }
}

export function DocsArticle({ doc }: { doc: DocPage }) {
  const index = docs.indexOf(doc),
    previous = docs[index - 1],
    next = docs[index + 1];
  return (
    <div className="docs-page-grid">
      <article className="docs-article">
        <div className="docs-breadcrumb">
          <Link href="/docs">Docs</Link>
          <span>/</span>
          <span>{doc.group}</span>
        </div>
        <div className="docs-title">
          <span className="docs-eyebrow">PPAY DOCUMENTATION · TESTNET</span>
          <h1>{doc.title}</h1>
          <p>{doc.description}</p>
        </div>
        <div className="docs-mobile-toc">
          <details>
            <summary>On this page</summary>
            <nav aria-label="Page sections">
              {doc.sections.map((s) => (
                <a key={s.id} href={"#" + s.id}>
                  {s.title}
                </a>
              ))}
            </nav>
          </details>
        </div>
        {doc.sections.map((section) => (
          <section className="docs-section" id={section.id} key={section.id}>
            <h2>
              {section.title}
              <a
                aria-label={"Link to " + section.title}
                className="docs-anchor"
                href={"#" + section.id}
              >
                #
              </a>
            </h2>
            {section.blocks.map((block, i) => (
              <Block block={block} key={i} />
            ))}
          </section>
        ))}
        <nav
          className="docs-pagination"
          aria-label="Previous and next document"
        >
          {previous ? (
            <Link href={docHref(previous.slug)}>
              <span>← Previous</span>
              <strong>{previous.title}</strong>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={docHref(next.slug)}>
              <span>Next →</span>
              <strong>{next.title}</strong>
            </Link>
          ) : (
            <Link href="/docs">
              <span>Back to start →</span>
              <strong>Introduction</strong>
            </Link>
          )}
        </nav>
      </article>
      <aside className="docs-toc">
        <nav aria-label="On this page">
          <p>On this page</p>
          {doc.sections.map((s) => (
            <a key={s.id} href={"#" + s.id}>
              {s.title}
            </a>
          ))}
        </nav>
        <div className="docs-toc-note">
          <span className="status-dot" /> Testnet only
          <p>Test tokens have no monetary value.</p>
          <Link href="/docs/security">Read the risks →</Link>
        </div>
      </aside>
    </div>
  );
}
