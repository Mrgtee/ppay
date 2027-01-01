import Link from "next/link";
import { LandingMotion } from "../components/landing-motion";
import { SettlementFeed } from "../components/settlement-feed";

export default function Home() {
  return (
    <LandingMotion>
      <section className="landing-hero">
        <svg
          className="payment-paths"
          viewBox="0 0 1440 740"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <path d="M-60 148 H240 Q275 148 300 185 L460 348 Q485 374 520 374 H1520" />
          <path d="M-60 585 H180 Q218 585 245 555 L370 412 Q399 374 440 374 H1520" />
          <path d="M760 -40 V126 Q760 177 808 205 L1065 350 Q1090 364 1120 364 H1520" />
          <path
            className="path-signal"
            d="M-60 148 H240 Q275 148 300 185 L460 348 Q485 374 520 374 H1520"
          />
          <path
            className="path-signal path-signal-delay"
            d="M-60 585 H180 Q218 585 245 555 L370 412 Q399 374 440 374 H1520"
          />
        </svg>
        <div className="landing-inner hero">
          <div className="hero-copy" data-reveal="hero">
            <div className="hero-kicker">
              <span className="status-dot" /> Confidential payments / BNB Chain
              testnet
            </div>
            <h1>
              <span className="headline-line">
                <span>Pay anyone</span>
              </span>{" "}
              <span className="headline-line accent-line">
                <span>privately</span>
              </span>
            </h1>
            <p>
              Send stablecoins by link or pool funds with a shared collection.
              Keep individual amounts confidential while settlement stays
              verifiable.
            </p>
            <div className="hero-actions">
              <Link className="button primary" href="/send">
                Create a payment <span aria-hidden="true">↗</span>
              </Link>
              <Link className="hero-text-link" href="/collect">
                Start a collection <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <div className="hero-trust">
              <span>
                Powered by <strong>Zama</strong>
              </span>
              <span className="trust-divider" />
              <span>
                <strong>BNB Chain</strong> testnet
              </span>
            </div>
          </div>
          <div className="hero-scene">
            <div className="scene-orbit orbit-one" aria-hidden="true" />
            <div className="scene-orbit orbit-two" aria-hidden="true" />
            <div className="scene-image">
              <img
                src="/brand/envelope.webp"
                alt="Ppay's sculpted violet payment envelope"
                fetchPriority="high"
              />
            </div>
            <div className="scene-card scene-card-top">
              <span className="scene-label">Payment amount</span>
              <div className="encrypted-value" aria-label="Encrypted amount">
                ••••• <span>cUSDC</span>
              </div>
              <span className="scene-chip">
                <span className="status-dot" /> Encrypted onchain
              </span>
            </div>
            <div className="scene-card scene-card-bottom">
              <img src="/brand/mark.svg" alt="" className="scene-mark" />
              <div>
                <strong>One link per recipient</strong>
                <span>Share it with the person you pay.</span>
              </div>
            </div>
            <span className="scene-caption">A Ppay payment, illustrated</span>
          </div>
        </div>
      </section>
      <section className="proof-section" id="proof">
        <div className="landing-inner">
          <SettlementFeed />
          <div className="protocol-strip" aria-label="Technology">
            <div>
              <span>01 / ENCRYPTION</span>
              <strong>Zama FHE</strong>
            </div>
            <div>
              <span>02 / NETWORK</span>
              <strong>BNB Smart Chain</strong>
            </div>
            <div>
              <span>03 / CONFIDENTIAL ASSET</span>
              <strong>ERC-7984 cUSDC</strong>
            </div>
            <div>
              <span>04 / VERIFICATION</span>
              <strong>Sourcify</strong>
            </div>
          </div>
        </div>
      </section>
      <section className="landing-section how-section" id="how-it-works">
        <div className="landing-inner how-layout">
          <div className="section-intro" data-reveal>
            <span className="section-index">
              <span>01</span> How it works
            </span>
            <h2>
              <span className="headline-line">
                <span>From your wallet</span>
              </span>{" "}
              <span className="headline-line">
                <span>to theirs</span>
              </span>
            </h2>
            <p>
              Pay anyone, from a single transfer to a batch of individual
              allocations. Each person receives a separate link and chooses
              their own receiving wallet.
            </p>
            <Link href="/send" className="button primary">
              Start a payment <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="flow-steps" data-reveal>
            <article className="flow-step">
              <span className="step-counter">01</span>
              <div>
                <h3>Choose an amount</h3>
                <p>
                  Enter one amount or add a row for each person. Set an expiry,
                  then approve funding in your wallet.
                </p>
              </div>
            </article>
            <article className="flow-step">
              <span className="step-counter">02</span>
              <div>
                <h3>Send the link</h3>
                <p>
                  Once funding is confirmed, copy each private claim link. Add a
                  separate unlock code if you want extra protection.
                </p>
              </div>
            </article>
            <article className="flow-step">
              <span className="step-counter">03</span>
              <div>
                <h3>They claim it</h3>
                <p>
                  The recipient chooses their own compatible wallet. If they do
                  not claim in time, you can recover the unused funds.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>
      <section className="landing-section collect-landing" id="collect">
        <div className="landing-inner how-layout">
          <div className="section-intro" data-reveal>
            <span className="section-index">
              <span>02</span> Ppay Collect
            </span>
            <h2>
              <span className="headline-line">
                <span>Fund a shared goal</span>
              </span>{" "}
              <span className="headline-line">
                <span>without revealing amounts</span>
              </span>
            </h2>
            <p>
              When several organisations co-fund a security audit or shared
              purchase, each can contribute according to its own budget without
              publishing its financial commitment. One collection link, one
              deadline and a transparent final decision.
            </p>
            <Link className="button primary" href="/collect">
              Create a collection <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="collect-landing-diagram" data-reveal>
            <div className="collect-diagram-label">
              CONFIDENTIAL FUNDING / ZAMA FHE
            </div>
            <div className="collect-diagram">
              <div>
                <span>Contributor A</span>
                <b>•••• cUSDC</b>
              </div>
              <div>
                <span>Contributor B</span>
                <b>•••• cUSDC</b>
              </div>
              <div className="collect-pool">
                <span>Encrypted total vs encrypted target</span>
                <b>Verified at deadline</b>
              </div>
            </div>
            <div className="collect-outcomes">
              <div>
                <span>TARGET REACHED</span>
                <strong>Pool released</strong>
                <p>Beneficiary withdraws the confidential total.</p>
              </div>
              <div>
                <span>TARGET MISSED</span>
                <strong>Individual refunds</strong>
                <p>Each contributor recovers their own funds.</p>
              </div>
            </div>
            <p className="small">
              Illustration of contract logic. Wallets, deadlines and outcomes
              are public.
            </p>
          </div>
        </div>
      </section>
      <section className="landing-section product-section" id="product">
        <div className="landing-inner">
          <div className="product-head section-intro" data-reveal>
            <span className="section-index">
              <span>03</span> Inside Ppay
            </span>
            <h2>
              <span className="headline-line">
                <span>One payment flow</span>
              </span>{" "}
              <span className="headline-line">
                <span>Two different views</span>
              </span>
            </h2>
            <p>
              Send and receive without sharing a public record of your payment
              amount. These screens are from the recorded BNB Smart Chain
              testnet walkthrough.
            </p>
          </div>
          <div className="product-grid" data-reveal>
            <figure className="product-frame">
              <figcaption>
                <span>01 / SENDER</span>
                <strong>Send a payment</strong>
              </figcaption>
              <img
                src="/product/send-testnet.webp"
                alt="Recorded Ppay sender interface showing two individual testnet allocations and their private payment total."
                width={1280}
                height={800}
                loading="lazy"
              />
              <p>
                Set different amounts, choose an expiry and fund the batch once.
              </p>
            </figure>
            <figure className="product-frame recipient-frame">
              <figcaption>
                <span>02 / RECIPIENT</span>
                <strong>Claim your own amount</strong>
              </figcaption>
              <img
                src="/product/claim-testnet.webp"
                alt="Recorded Ppay recipient interface showing a revealed mock amount and a successful confidential claim."
                width={1280}
                height={800}
                loading="lazy"
              />
              <p>
                Reveal only your allocation and receive it in your own wallet.
              </p>
            </figure>
          </div>
          <a
            className="hero-text-link"
            href="https://youtu.be/5LOUTOlXbMY"
            target="_blank"
            rel="noreferrer"
          >
            Watch the full walkthrough <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>
      <section className="landing-section privacy-section" id="privacy">
        <div className="landing-inner privacy-layout">
          <div className="privacy-visual" data-reveal aria-hidden="true">
            <div className="privacy-rings">
              <div />
              <div />
              <div />
            </div>
            <div className="privacy-glass">
              <img src="/brand/mark.svg" alt="" />
              <span>Amount</span>
              <strong>••••••</strong>
              <span className="scene-chip">
                <span className="status-dot" /> Confidential
              </span>
            </div>
            <div className="privacy-verify">
              <span className="status-dot" /> Verified onchain
            </div>
          </div>
          <div className="section-intro" data-reveal>
            <span className="section-index">
              <span>04</span> Privacy, explained
            </span>
            <h2>
              <span className="headline-line">
                <span>Private amounts,</span>
              </span>{" "}
              <span className="headline-line">
                <span>public proof</span>
              </span>
            </h2>
            <p>
              Zama encrypts the amounts in your browser. The contract can add
              them together, check funding and settle payments without revealing
              the numbers. The sender can reveal each allocation; a link holder
              can reveal only their own payment. In Collect, contributors can
              reveal their own credited total and only the successful
              beneficiary can reveal the aggregate.
            </p>
            <div className="privacy-facts">
              <div>
                <strong>Encrypted</strong>
                <span>
                  Payment amounts, collection targets, contributions and
                  confidential token balances.
                </span>
              </div>
              <div>
                <strong>Public</strong>
                <span>
                  Wallet addresses, fees, timing, batch size and settlement
                  status, collection deadlines and outcomes.
                </span>
              </div>
            </div>
            <Link href="/docs/privacy" className="hero-text-link">
              See who can reveal an amount <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>
      <section className="landing-section landing-end">
        <div className="landing-inner end-panel" data-reveal>
          <div>
            <span className="section-index">
              <span>05</span> Try Ppay
            </span>
            <h2>
              <span className="headline-line">
                <span>Send or collect privately</span>
              </span>
            </h2>
            <p>
              Try the full payment flow on BNB Smart Chain testnet. Test tokens
              have no monetary value.
            </p>
          </div>
          <Link href="/send" className="button primary">
            Open app <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </LandingMotion>
  );
}
