import Link from "next/link";
export const metadata = { title: "Help and privacy" };
export default function Help() {
  return (
    <section className="workspace help-copy">
      <div className="page-head">
        <div>
          <span className="eyebrow">Help and privacy</span>
          <h1>How Ppay works</h1>
          <p>
            A practical guide to funding, sharing and claiming payment links.
          </p>
        </div>
      </div>
      <div className="panel">
        <h2>Prepare test funds</h2>
        <p>
          Connect a compatible wallet on BNB Smart Chain testnet. Get free tBNB
          for network fees, then mint and shield mock USDC in{" "}
          <Link className="text-link" href="/wallet">
            Wallet
          </Link>
          . This is a testnet application, not a way to pay real money.
        </p>
        <h2>Send and share</h2>
        <p>
          Enter an amount and expiry. For several recipients, make one row per
          person. Ppay encrypts the amounts in your browser and requests one
          confidential funding transfer. A second verified result confirms that
          the batch was actually funded. Keep the tab open until your links are
          ready, then copy each link separately. Ppay cannot recover a lost link
          key.
        </p>
        <h2>Claim</h2>
        <p>
          Open the original link, reveal the amount and connect the wallet you
          want to receive the confidential token. Review the receiving address
          before claiming. The final proof confirms the transfer. Your wallet
          needs tBNB to cover network fees. Do not claim directly to an exchange
          or any wallet that cannot manage confidential tokens.
        </p>
        <h2>Recover an unclaimed payment</h2>
        <p>
          After expiry, the original sender can recover unused funds in
          Activity. If a transfer has already started, it is locked to the
          original destination. Verify its status rather than attempting a new
          payment.
        </p>
        <h2>What is private?</h2>
        <ul>
          <li>
            The payment amounts and confidential token balances are encrypted.
          </li>
          <li>
            Each link has a separate credential. Only the parties authorized for
            an amount can decrypt it through Zama.
          </li>
          <li>
            Addresses, timing, number of payments, transaction fees and success
            or failure of funding and settlement are still public.
          </li>
          <li>
            Shielding ordinary tokens can reveal the original amount. People who
            receive a link or decrypted information can share it.
          </li>
        </ul>
        <p>
          Ppay does not store a recipient address before the claim. The private
          credential is processed inside the browser; it is never sent to our
          server. Treat the link like cash. Anyone who obtains it may claim its
          allocated payment.
        </p>
        <h2>Download a receipt</h2>
        <p>
          The payer or receiving wallet can sign and download a receipt after
          verified settlement. Its plaintext amount is an attestation from that
          wallet, not an independent public proof of the amount. Keep the file
          private unless you intend to disclose it.
        </p>
        <h2>When a transaction is pending</h2>
        <p>
          Do not immediately create another batch. A confirmed transaction is
          not necessarily a settled confidential transfer. Check Activity to
          find the original batch or payment and resume verification. If the
          provider is temporarily unavailable, try again later.
        </p>
        <Link href="/send" className="button primary">
          Create a payment →
        </Link>
      </div>
    </section>
  );
}
