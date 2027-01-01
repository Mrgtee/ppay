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
            How to pay someone, get paid and understand what the blockchain can
            see.
          </p>
          <Link className="text-link" href="/docs">
            Read the complete documentation ↗
          </Link>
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
        <h2>Withdraw a confidential balance</h2>
        <p>
          In Wallet, you can convert cUSDC back to ordinary mock USDC in your
          connected wallet. The amount withdrawn becomes public. Confirm that
          you understand this before proceeding. If the withdrawal is
          interrupted, resume the original unwrap transaction in Wallet rather
          than withdrawing a second time.
        </p>
        <h2>Recover an unclaimed payment</h2>
        <p>
          After expiry, the original sender can recover unused funds in
          Activity. If a transfer has already started, it is locked to the
          original destination. Verify its status rather than attempting a new
          payment.
        </p>
        <h2>Collect funds privately</h2>
        <p>
          Use{" "}
          <Link href="/collect" className="text-link">
            Collect
          </Link>{" "}
          to set a target and a fixed deadline, then share the collection link.
          Your connected wallet is the beneficiary. Each participant funds their
          contribution from their own confidential balance. After the deadline,
          any connected wallet can request and verify the signed yes/no outcome.
          If successful, only the beneficiary can withdraw the pool. Otherwise,
          each contributing wallet requests and verifies its own refund.
        </p>
        <p>
          Your target and contributions stay encrypted. A contributor can reveal
          only their own credited amount; the beneficiary may reveal the
          aggregate after success, not each contribution. If verification is
          unavailable for seven days after the deadline, anyone can open
          refunds. A pending transfer must be verified before retrying its
          unpaid remainder.
        </p>
        <p>
          There is no live public progress bar. Wallet addresses, transaction
          activity, deadline and final outcome remain public. A small group,
          colluding participants or someone who knows the conversion amounts may
          infer contributions. Ppay does not hide identities or prevent
          participants from sharing what they know.
        </p>
        <h2>What is private?</h2>
        <ul>
          <li>
            Zama encrypts each amount in the sender’s browser before it is sent
            to the contract. The contract adds and compares encrypted values;
            only a signed yes/no funding or settlement result becomes public.
          </li>
          <li>
            The sender can reveal the batch total and each allocation. Each link
            has a separate key that can reveal only its own allocation. The
            receiving wallet can reveal what it actually received; a different
            recipient cannot decrypt that amount.
          </li>
          <li>
            Wallet and claim-authority addresses, timing, number of payments,
            transaction fees and funding or settlement status are public.
            Confidential amounts do not make payments anonymous.
          </li>
          <li>
            Shielding ordinary tokens can reveal the original amount. People who
            receive a link or decrypted information can share it.
          </li>
        </ul>
        <p>
          Ppay does not need a recipient wallet address before the claim. The
          link key is handled locally in the browser, not sent to Ppay’s server.
          Anyone holding a standard link can claim it; a protected link also
          needs its separate unlock code. Share links privately and send unlock
          codes through a different channel. Notes in the links use browser
          encryption, separate from Zama’s onchain amount encryption.
        </p>
        <h2>See a real payment onchain</h2>
        <p>
          You can look up a completed testnet payment without a wallet. Its
          status is public, but its amount remains hidden unless you have
          permission to reveal it.
        </p>
        <div className="actions">
          <Link
            className="button secondary"
            href="/activity?payment=0x854e27d92ff9915b5cc742a99cedcab48c4adbe13a2eb65caddf32ea7bf30ac4"
          >
            Inspect a verified payment
          </Link>
          <a
            className="text-link"
            target="_blank"
            rel="noreferrer"
            href="https://testnet.bscscan.com/tx/0x68bb26ef93294d19ca3caa45cd5d578d86cd8e1bea4808e91f86c5852cfb4634"
          >
            View settlement on BscScan ↗
          </a>
        </div>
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
