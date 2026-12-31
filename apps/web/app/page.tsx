import Link from "next/link";
import { LandingMotion } from "../components/landing-motion";

export default function Home() {
  return (
    <LandingMotion>
      <section className="landing-hero">
        <div className="landing-inner hero">
          <div className="hero-copy" data-reveal="hero">
            <div className="hero-kicker">
              <span className="status-dot" /> Confidential payments on BNB Chain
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
              Send stablecoins with a link. No need to ask for a wallet address
              first, and no need to make the amount public.
            </p>
            <div className="hero-actions">
              <Link className="button primary" href="/send">
                Create a payment <span aria-hidden="true">↗</span>
              </Link>
              <a className="hero-text-link" href="#how-it-works">
                See how it works <span aria-hidden="true">↓</span>
              </a>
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
      <div className="landing-band">
        <div className="landing-inner band-copy" data-reveal>
          <span>For contributor payments, reimbursements and gifts</span>
          <span>One payment or a whole batch</span>
        </div>
      </div>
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
              Pay contributors at different rates without handing everyone a
              public pay record. Create a separate link for each person, even if
              you do not know their wallet address yet.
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
              <span>02</span> Privacy, explained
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
              can reveal only their own payment.
            </p>
            <div className="privacy-facts">
              <div>
                <strong>Encrypted</strong>
                <span>Payment amounts and confidential token balances.</span>
              </div>
              <div>
                <strong>Public</strong>
                <span>
                  Wallet addresses, fees, timing, batch size and settlement
                  status.
                </span>
              </div>
            </div>
            <Link href="/help" className="hero-text-link">
              See who can reveal an amount <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>
      <section className="landing-section landing-end">
        <div className="landing-inner end-panel" data-reveal>
          <div>
            <span className="section-index">
              <span>03</span> Try Ppay
            </span>
            <h2>
              <span className="headline-line">
                <span>Send your first link</span>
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
