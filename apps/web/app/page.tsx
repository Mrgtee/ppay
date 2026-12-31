import Link from "next/link";

export default function Home() {
  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">
            <span className="status-dot" /> CONFIDENTIAL PAYMENTS ON BNB CHAIN
          </span>
          <h1>
            Pay anyone.
            <br />
            <span>Privately.</span>
          </h1>
          <p>
            Send stablecoins through a link, without asking for a wallet address
            first. Keep each payment amount between you and the person you pay.
          </p>
          <div className="hero-actions">
            <Link className="button primary" href="/send">
              Create a payment <span aria-hidden>↗</span>
            </Link>
            <Link className="button secondary" href="/help">
              How it works
            </Link>
          </div>
          <span className="small muted">Built with Zama FHE · BSC testnet</span>
        </div>
        <div className="hero-art">
          <img src="/brand/envelope.png" alt="A violet payment envelope" />
          <div className="art-caption">
            <span className="pill">One link. One recipient.</span>
            <span>Share privately. Claim securely.</span>
          </div>
        </div>
      </section>
      <section className="how-section">
        <div>
          <span className="eyebrow">SIMPLE BY DESIGN</span>
          <h2>A link for each person.</h2>
          <p className="muted">
            From a single gift to a contributor payout, the process stays the
            same.
          </p>
        </div>
        <div className="steps">
          <article>
            <span className="step-num">01</span>
            <h3>Create</h3>
            <p>
              Choose one payment or a batch. Review the amounts and fund the
              escrow using your wallet.
            </p>
          </article>
          <article>
            <span className="step-num">02</span>
            <h3>Share</h3>
            <p>
              Once funding is confirmed, each payment has its own private claim
              link.
            </p>
          </article>
          <article>
            <span className="step-num">03</span>
            <h3>Claim</h3>
            <p>
              The recipient connects a compatible wallet and claims. Unclaimed
              funds can be recovered after expiry.
            </p>
          </article>
        </div>
      </section>
      <section className="privacy-banner">
        <div>
          <span className="eyebrow">PRIVACY, EXPLAINED</span>
          <h2>
            Amounts stay encrypted.
            <br />
            Transactions stay verifiable.
          </h2>
        </div>
        <p>
          Ppay uses Zama's fully homomorphic encryption to calculate and verify
          payments without revealing their amounts onchain. Wallet addresses,
          fees and the timing of transactions remain public.
        </p>
      </section>
    </div>
  );
}
