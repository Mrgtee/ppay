export type DocLink = { title: string; href: string; description?: string };
export type DocBlock =
  | { kind: "text"; text: string }
  | { kind: "steps" | "list"; items: string[] }
  | { kind: "table"; columns: string[]; rows: string[][] }
  | { kind: "note"; title: string; text: string; tone: "info" | "warning" }
  | { kind: "links"; links: DocLink[] }
  | { kind: "code"; text: string }
  | { kind: "flow"; items: { title: string; description: string }[] };
type DocSection = { id: string; title: string; blocks: DocBlock[] };
export type DocPage = {
  slug: string;
  title: string;
  description: string;
  group: string;
  sections: DocSection[];
};
const p = (text: string): DocBlock => ({ kind: "text", text });
const steps = (...items: string[]): DocBlock => ({ kind: "steps", items });
const list = (...items: string[]): DocBlock => ({ kind: "list", items });
const table = (columns: string[], rows: string[][]): DocBlock => ({
  kind: "table",
  columns,
  rows,
});
const note = (
  title: string,
  text: string,
  tone: "info" | "warning" = "info",
): DocBlock => ({ kind: "note", title, text, tone });
const links = (...links: DocLink[]): DocBlock => ({ kind: "links", links });
const code = (text: string): DocBlock => ({ kind: "code", text });
const flow = (
  ...items: { title: string; description: string }[]
): DocBlock => ({ kind: "flow", items });
const section = (
  id: string,
  title: string,
  ...blocks: DocBlock[]
): DocSection => ({ id, title, blocks });
const source = "https://github.com/Mrgtee/ppay";
const explorer = "https://testnet.bscscan.com";
const escrow = "0x8E2eBBD406127B76FfE61bb2624a2d536a5697FE";
const collect = "0x3816b8B383E191C23c321cD7755dAd69B6B32aBa";
const cUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const usdc = "0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc";
const paidId =
  "0x428419e739b96356f445de5df786dd9e5d42ba84e736408e8c3b7c3a5c48b041";
const failedId =
  "0xb300253cfe2032d4b8f4fb514eddb043376aaa6fb4df4872df0dd79ec29aa181";
const tx = (hash: string) => explorer + "/tx/" + hash;
export const docs: DocPage[] = [
  {
    slug: "",
    title: "Introduction",
    group: "Getting started",
    description:
      "A practical guide to confidential payments and shared funding with Ppay.",
    sections: [
      section(
        "what-is-ppay",
        "What is Ppay?",
        p(
          "Ppay is a decentralised payment application that lets people send and collect stablecoins without publishing individual amounts on a public blockchain. It uses Zama’s fully homomorphic encryption (FHE) and confidential tokens on BNB Smart Chain testnet.",
        ),
        p(
          "A normal stablecoin transfer exposes the amount and the addresses involved. That creates problems when people have different compensation, negotiated rates or budgets. Ppay keeps the amounts encrypted while the network verifies that payments and settlements are valid.",
        ),
        note(
          "Current release",
          "Ppay runs on BNB Smart Chain testnet. All funds are mock tokens with no monetary value. The contracts are source-verified, but this is not an audited service for real funds.",
        ),
      ),
      section(
        "available",
        "What is available today",
        table(
          ["Item", "Current release"],
          [
            ["Network", "BNB Smart Chain testnet · chain ID 97"],
            ["Asset", "cUSDCMock (ERC-7984), backed by ordinary mock USDC"],
            ["Cryptography", "Zama FHE, access control and signed KMS results"],
            [
              "Send",
              "Single and batch claim links, protected links, expiry recovery",
            ],
            [
              "Collect",
              "Encrypted target, contributions, proof-gated payout and independent refunds",
            ],
            [
              "Verification",
              "Two deployed escrows with exact Sourcify bytecode matches",
            ],
            [
              "Service charge",
              "None on the current testnet build; wallets pay testnet gas",
            ],
          ],
        ),
        links({
          title: "View deployed contracts and transactions",
          href: "/docs/contracts",
          description:
            "Read independently verifiable testnet evidence, not simulated balances.",
        }),
      ),
      section(
        "two-ways",
        "Two ways to move funds",
        table(
          ["Feature", "Who uses it", "What happens"],
          [
            [
              "Send",
              "An individual, team or organisation paying someone",
              "Create a single payment or batch of up to 10 separately claimable links. Each recipient chooses their receiving wallet.",
            ],
            [
              "Collect",
              "A group funding an agreed goal",
              "Create a link with an encrypted target and deadline. Contributors fund it separately. The contract verifies the outcome and allows a payout or individual refunds.",
            ],
          ],
        ),
        links(
          {
            title: "Send payments",
            href: "/docs/send",
            description: "Create, fund and share links.",
          },
          {
            title: "Collect funds",
            href: "/docs/collect",
            description: "Coordinate a shared funding goal.",
          },
        ),
      ),
      section(
        "where-it-fits",
        "When Ppay is useful",
        list(
          "Freelance and contributor payments: pay people different agreed rates without making their amounts public.",
          "Private disbursements: send individually claimable payments to recipients whose wallet addresses are not known in advance.",
          "Joint funding: organisations or DAOs contribute to an audit, shared purchase or grant without revealing individual commitments.",
        ),
        p(
          "Ppay protects amounts, not identities. Addresses, transaction relationships, timing, fees and settlement status remain public. It is not a mixer, and ordinary-token conversion can reveal its amount.",
        ),
      ),
      section(
        "start-here",
        "Start here",
        links(
          {
            title: "Quickstart",
            href: "/docs/quickstart",
            description: "Prepare test funds and make your first payment.",
          },
          {
            title: "Understanding confidentiality",
            href: "/docs/privacy",
            description: "What is encrypted and who can decrypt it.",
          },
          {
            title: "Contracts and verified evidence",
            href: "/docs/contracts",
            description: "Inspect real transactions and deployed sources.",
          },
          {
            title: "Run Ppay locally",
            href: "/docs/developers",
            description: "Source code, configuration and tests.",
          },
        ),
      ),
    ],
  },
  {
    slug: "quickstart",
    title: "Quickstart",
    group: "Getting started",
    description:
      "Prepare a testnet wallet and complete your first confidential payment.",
    sections: [
      section(
        "requirements",
        "What you need",
        list(
          "A compatible EVM wallet, such as MetaMask, Rabby, Rainbow or Trust Wallet. Ppay also supports compatible WalletConnect wallets.",
          "BNB Smart Chain testnet (chain ID 97), not BNB mainnet.",
          "Free testnet BNB (tBNB) for network gas; the sender and recipient each need gas.",
          "Mock USDC, which can be minted free through Ppay and shielded into confidential cUSDC.",
        ),
        links({
          title: "BNB Chain testnet faucet",
          href: "https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/",
          description: "Get testnet gas, not real funds.",
        }),
      ),
      section(
        "prepare-wallet",
        "Prepare confidential test funds",
        steps(
          "Open Wallet and select Connect wallet. Choose your wallet and approve the connection. If the network is wrong, switch to BSC testnet.",
          "Enter an amount of mock USDC (up to 1,000 per mint) and select Mint test USDC. Confirm in your wallet.",
          "Select Shield into cUSDC and approve the necessary allowance and shielding transactions. Wait for confirmation.",
          "Use the reveal button to view your confidential balance. A decryption signature grants access to authorised encrypted values.",
        ),
        links({
          title: "Open Wallet",
          href: "/wallet",
          description: "Mint, shield and reveal your test balance.",
        }),
        note(
          "Shielding is public",
          "The ordinary token amount used to shield is visible onchain. Subsequent confidential transfers do not publish their amounts.",
        ),
      ),
      section(
        "first-payment",
        "Send and claim",
        steps(
          "Open Send, enter a small amount such as 0.10 cUSDC, set an expiry, and select Review payment.",
          "Confirm Fund and verify. Ppay encrypts the amounts, requests fresh 15-minute operator access, then asks you to fund and verify the signed result.",
          "Copy the confirmed claim link. Open it in a separate browser or device using a second testnet wallet.",
          "Reveal the amount, connect the receiving wallet and claim it. Complete settlement verification.",
          "Open Activity or look up the public payment ID to confirm settlement. You can reveal the amount with an authorised wallet.",
        ),
        links(
          { title: "Start sending", href: "/send" },
          { title: "Claim and recover", href: "/docs/claim" },
          { title: "Try a collection instead", href: "/collect" },
        ),
      ),
      section(
        "read-only",
        "Explore without a wallet",
        p(
          "Reviewers can inspect completed settlement without connecting. Public records show status and transaction evidence, never an authorised wallet’s private amount.",
        ),
        links(
          {
            title: "Inspect a settled payment",
            href: "/activity?payment=0x7d43b668aab22b1d09d44ffedbccc8403935f3e4e1341eb6e8af3cda27205c9f",
          },
          {
            title: "Inspect a successful collection",
            href: "/collect/" + paidId,
          },
          {
            title: "Inspect a refunded collection",
            href: "/collect/" + failedId,
          },
        ),
      ),
    ],
  },
  {
    slug: "send",
    title: "Send payments",
    group: "Product guides",
    description:
      "Send a confidential payment or fund several individual payments in one batch.",
    sections: [
      section(
        "single",
        "Create a single payment",
        steps(
          "Connect your BSC testnet wallet and fund it with confidential cUSDC in Wallet.",
          "Open Send, enter a positive amount with up to six decimal places, and choose the claim expiry.",
          "Optionally add a private note or protect the link with a separate unlock code.",
          "Review the amount and expiry, then select Fund and verify. Approve the fresh 15-minute operator request and confirm the funding and verification transactions.",
          "Wait until funding is verified, then copy the link or share its QR code with the intended recipient.",
        ),
        note(
          "Keep the original link",
          "Ppay generates the link key in your browser. It does not have a server-side copy that can recover a lost link. Save the link and any separate unlock code before leaving.",
          "warning",
        ),
        links({ title: "Send a payment", href: "/send" }),
      ),
      section(
        "batch",
        "Multiple payments and CSV",
        p(
          "With Multiple payments, one sender can fund up to ten individual allocations. The contract computes the encrypted batch total, but each allocation gets its own authority and link. Different recipients cannot decrypt each other’s amounts.",
        ),
        steps(
          "Choose Multiple payments and enter a label and amount for each person, or import a CSV.",
          "Review all rows. Apply to all fills an equal amount if required.",
          "Fund and verify once. Copy each separate link and any unlock code.",
        ),
        code("label,amount\nDesign,12.50\nResearch,7.25"),
        p(
          "Labels are for local review, not recipient names in the contract. Ppay supports positive amounts up to 1,000,000 mock cUSDC per allocation; available balance and network limits still apply.",
        ),
      ),
      section(
        "funding",
        "Funding verification",
        p(
          "The browser encrypts amounts using Zama. The escrow validates the values and requests a confidential transfer. An encrypted token transfer can return zero or an incomplete amount, so Ppay verifies the actual encrypted transfer against the requested total before activating links.",
        ),
        p(
          "A transaction receipt is not proof that the requested amount moved. If verification is interrupted, resume the original batch from Send or Activity. Failed funding cannot create claimable links; the sender can recover any actual amount received.",
        ),
      ),
      section(
        "share",
        "Share safely",
        list(
          "Use a private channel for each link. A standard link is a bearer credential: anyone holding it can claim.",
          "For protected links, share the unlock code separately. Do not publish both together.",
          "Choose a suitable expiry. The original payer can recover unused funds after expiry.",
          "The optional note is encrypted in the browser. A recipient who opens it can still disclose it.",
        ),
        links(
          { title: "How recipients claim", href: "/docs/claim" },
          { title: "Link security and privacy", href: "/docs/privacy" },
        ),
      ),
    ],
  },
  {
    slug: "claim",
    title: "Claim, recover and verify",
    group: "Product guides",
    description:
      "Receive a payment, recover unused funds, and understand settlement evidence.",
    sections: [
      section(
        "claim",
        "Receive a payment",
        steps(
          "Open the original link from the sender. If protected, enter its separately shared unlock code.",
          "Reveal your individual amount and review the link status. Connect the wallet you want to receive the payment into.",
          "Check the destination address and confirm the claim. Your wallet needs testnet gas. Verify the signed settlement result.",
          "Once the payment is verified as claimed, check your balance in Wallet. You can keep cUSDC confidential or voluntarily convert to ordinary mock USDC.",
        ),
        note(
          "Use a compatible receiving wallet",
          "Do not claim directly to an exchange. The receiving wallet needs to manage confidential tokens and sign the claim.",
        ),
      ),
      section(
        "expiry",
        "Recover unused or failed funding",
        p(
          "The original payer can recover an unclaimed allocation after expiry. A successful claim or recovery cannot be repeated. An in-progress transfer is locked to its destination until verified.",
        ),
        steps(
          "Connect the original sender in Activity and locate the relevant batch or payment ID.",
          "If an allocation expired, use the recovery action and complete verification. If funding failed, use the failed-batch refund action if available.",
          "If a partial transfer is recorded, retry only the unpaid remainder. Do not create another payment merely because verification is pending.",
        ),
        links({ title: "Open Activity", href: "/activity" }),
      ),
      section(
        "activity",
        "Check status and download receipts",
        p(
          "Activity reads public events and contract records. A full batch or payment ID can be looked up without a wallet. Connect the payer or receiving wallet to reveal authorised amounts or download a signed receipt.",
        ),
        table(
          ["Status", "Meaning"],
          [
            [
              "Funded / ready to claim",
              "Signed funding check passed; link can be used before expiry.",
            ],
            [
              "Verifying claim or recovery",
              "A transfer was requested; a signed completion proof is still needed.",
            ],
            [
              "Claim incomplete / recovery incomplete",
              "The entire allocation did not move. Retry only the unpaid remainder.",
            ],
            [
              "Claimed / recovered",
              "The contract verified the allocated transfer is complete.",
            ],
          ],
        ),
        note(
          "Receipts disclose amounts",
          "A downloaded receipt is a voluntary wallet-signed statement of the revealed amount, not independent public proof of the plaintext amount. Keep it private unless you want to disclose it.",
        ),
      ),
      section(
        "public-proof",
        "Inspect a real payment",
        links(
          {
            title: "Public payment record",
            href: "/activity?payment=0x7d43b668aab22b1d09d44ffedbccc8403935f3e4e1341eb6e8af3cda27205c9f",
          },
          {
            title: "Verified settlement transaction",
            href: tx(
              "0x999e22891dfdda8775e99a912fd280b73afbcacdeab2a0cd4ded02944ea6394d",
            ),
          },
          {
            title: "Send and Claim walkthrough",
            href: "https://youtu.be/5LOUTOlXbMY",
          },
        ),
      ),
    ],
  },
  {
    slug: "collect",
    title: "Collect funds",
    group: "Product guides",
    description:
      "Pool confidential contributions toward a fixed target, with an onchain decision and individual refunds.",
    sections: [
      section(
        "use-case",
        "Why Collect exists",
        p(
          "Several DAOs may agree to fund the same smart contract security audit. Each DAO has its own budget and contributes what it can, but it may not want other participants or the public to know its commitment.",
        ),
        p(
          "With Collect, participants fund an escrow through one link. The target and contributions remain encrypted. At the deadline, Zama checks whether the total meets the target. If the signed result succeeds, the beneficiary may withdraw the pool; otherwise each contributor may recover its own funds.",
        ),
        note(
          "Agree on the goal first",
          "Only the beneficiary can reveal the encrypted target. Contributors cannot independently check the organiser's privately stated target before contributing. Trust the stated target, not the organiser’s custody of the funds.",
          "warning",
        ),
      ),
      section(
        "create",
        "Create a collection",
        steps(
          "Connect the beneficiary’s BSC testnet wallet in Collect. This wallet receives the successful pool.",
          "Enter the agreed target (positive, up to one million test cUSDC), and choose a funding window from five minutes to 30 days.",
          "Review and Create encrypted collection. After confirmation, copy the public collection link.",
          "Share the link, agreed purpose and target with participants. The beneficiary, target and deadline cannot be edited after creation.",
        ),
        links({ title: "Open Collect", href: "/collect" }),
      ),
      section(
        "contribute",
        "Contribute as a participant",
        steps(
          "Open the shared link. Check the beneficiary address, deadline and collection ID. Confirm the stated goal with the organiser.",
          "Connect your wallet, prepare confidential cUSDC in Wallet and enter the contribution.",
          "Review and Confirm contribution. Approve fresh 15-minute operator access after encryption and confirm the encrypted transfer.",
          "Reveal your own credited total to check the actual amount transferred. You may contribute more than once before the deadline.",
        ),
        p(
          "The escrow credits actual amounts returned by the confidential token, not amounts merely requested. A transfer can credit less or zero. The organiser cannot see individual contributions from other wallets.",
        ),
      ),
      section(
        "resolve",
        "Resolve, withdraw or refund",
        steps(
          "After the deadline, any connected wallet can select Close funding window. The escrow freezes the encrypted comparison result.",
          "Select Verify collection outcome and confirm the signed Zama KMS proof. No public progress percentage or early threshold is released.",
          "If the target was met, the beneficiary may reveal the aggregate, select Withdraw pool and verify the payout.",
          "If it failed, each contributing wallet can select Request my refund and Verify my refund. Funds return to that wallet.",
          "If no outcome is finalized within seven days of the funding deadline, anyone can select Open individual refunds. Completion still requires the token and FHE network.",
        ),
        note(
          "Settlement is permissionless, not automatic",
          "A wallet must submit the close and proof transactions. The deadline is not a background transaction. Once a payout or refund begins, verification is required before retrying its unpaid remainder.",
        ),
      ),
      section(
        "history",
        "Find your collections",
        p(
          "Connect the same wallet in Collect and select Find collections to discover IDs from recent onchain events. Load older collections or paste the full ID or link for direct lookup. No wallet is needed to inspect public status.",
        ),
        links(
          {
            title: "Successful testnet collection",
            href: "/collect/" + paidId,
            description: "Verified outcome and completed pool payout.",
          },
          {
            title: "Unsuccessful testnet collection",
            href: "/collect/" + failedId,
            description: "Verified outcome and both individual refunds.",
          },
          {
            title: "Collection contract design",
            href: "/docs/protocol#collect",
          },
        ),
      ),
    ],
  },
  {
    slug: "wallet",
    title: "Wallet and test tokens",
    group: "Product guides",
    description:
      "Connect a supported wallet, shield tokens, reveal balances and withdraw safely.",
    sections: [
      section(
        "network",
        "Network and assets",
        table(
          ["Item", "Value"],
          [
            ["Network", "BNB Smart Chain testnet"],
            ["Chain ID", "97"],
            ["Gas asset", "tBNB"],
            ["Ordinary token", "USDCMock"],
            ["Confidential token", "cUSDCMock"],
            ["Decimals", "6"],
            ["Value", "Test tokens only; no monetary value"],
          ],
        ),
        links(
          { title: "Wallet", href: "/wallet" },
          {
            title: "Official testnet faucet",
            href: "https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/",
          },
        ),
      ),
      section(
        "shield",
        "Mint and shield",
        p(
          "Ordinary mock USDC has a transparent balance and transfer amount. Shielding wraps it into cUSDC, an ERC-7984 confidential token that supports encrypted balances and transfers.",
        ),
        steps(
          "Mint up to 1,000 ordinary mock USDC at a time in Wallet.",
          "Enter the amount to shield and select Shield into cUSDC. Approve the necessary transactions.",
          "Use the reveal control to see your authorised confidential balance.",
        ),
        note(
          "Do not fund with real assets",
          "Use the mock token mint and testnet faucet. The contracts intentionally do not accept mainnet funds.",
          "warning",
        ),
      ),
      section(
        "withdraw",
        "Convert back to ordinary mock USDC",
        steps(
          "Open Wallet, enter the amount to withdraw and read the disclosure.",
          "Tick the consent box confirming that the withdrawal amount becomes public. Select Withdraw mock USDC.",
          "Confirm the unwrap request and, when requested, its proof finalization. Check the ordinary token balance.",
        ),
        p(
          "If interrupted, resume the original withdrawal request from Wallet. Check the request’s status rather than initiating another withdrawal.",
        ),
        note(
          "Privacy boundary",
          "Shielding and unshielding amounts are public. Keep tokens confidential if you want subsequent transfers to remain amount-confidential.",
        ),
      ),
      section(
        "operators",
        "Wallet signatures and operator access",
        p(
          "Ppay requests fresh 15-minute ERC-7984 operator access after encrypting each funding or contribution input, so a previous permission cannot expire during encryption. Review the address and expiry in your wallet. The payment operator can be revoked in Wallet; collection operator access is separate, expires or can be revoked directly through the token. Revoking an operator does not undo confirmed payments.",
        ),
        p(
          "A wallet connection, decryption signature, operator approval and transaction are different actions. Approve them only for the expected origin and chain. Ppay never needs your wallet’s recovery phrase or private key.",
        ),
      ),
    ],
  },
  {
    slug: "privacy",
    title: "Confidentiality and permissions",
    group: "Protocol",
    description:
      "Exactly what is encrypted, who can decrypt it, and what the public ledger still shows.",
    sections: [
      section(
        "fhe",
        "What fully homomorphic encryption changes",
        p(
          "Encryption normally prevents reading a value without a key. Fully homomorphic encryption (FHE) also permits selected computations over encrypted values. Ppay adds encrypted payments, compares encrypted totals and calculates unpaid remainders without exposing those numbers to the public ledger.",
        ),
        p(
          "Zama’s SDK encrypts inputs in the browser. Smart contracts use the FHE library to process ciphertext handles. The coprocessor network executes computations; the host chain enforces access permissions and verifies signed results from the key management service (KMS).",
        ),
        links(
          { title: "Zama protocol", href: "https://docs.zama.org/protocol" },
          {
            title: "Zama KMS",
            href: "https://docs.zama.org/protocol/protocol/overview/kms",
          },
        ),
      ),
      section(
        "visibility",
        "Who can see what",
        table(
          ["Data", "Visibility"],
          [
            [
              "Individual Send allocation",
              "Original payer and that link’s claim authority. Other link holders cannot decrypt it.",
            ],
            [
              "Send amount actually received",
              "Payer and authorised destination wallet.",
            ],
            ["Send batch funding total", "Original payer."],
            ["Collection target", "Beneficiary that created the collection."],
            [
              "Collection contribution",
              "The contributing wallet’s own cumulative credit.",
            ],
            [
              "Collection aggregate",
              "Beneficiary only after a successful verified outcome.",
            ],
            [
              "Confidential wallet balance",
              "Wallet owner and authorised operations according to the token's access policy.",
            ],
            [
              "Payment notes",
              "Standard link holder, or protected link and unlock code holder, through separate browser encryption.",
            ],
            [
              "Public metadata",
              "Wallet and claim-authority addresses, transaction relationships, timing, deadlines, fees, batch size and outcomes.",
            ],
            [
              "Token conversion",
              "Ordinary-token shielding and withdrawal amounts are public.",
            ],
          ],
        ),
      ),
      section(
        "proofs",
        "Why signed proofs are public",
        p(
          "A contract compares the actual transferred amount with the requested amount under FHE. Rather than reveal the amounts, it makes the yes/no result publicly decryptable. Zama’s KMS signs it, and the contract verifies the proof before marking funding or settlement complete.",
        ),
        p(
          "Collect does the same at a fixed deadline: the encrypted target is compared with the encrypted total, and only the outcome is public. Success also authorises the beneficiary to decrypt the aggregate, not another wallet’s individual credit.",
        ),
      ),
      section(
        "limits",
        "Confidentiality is not anonymity",
        list(
          "Addresses and transaction relationships remain public. Ppay does not hide identities, timings or fees.",
          "A single-contributor collection, or colluding participants who know amounts and the successful aggregate, may allow inference of contributions.",
          "An authorised viewer can voluntarily disclose what they decrypt.",
          "Standard payment links are bearer credentials. Protected links also require a separate unlock code but do not verify identity.",
          "The collection target is private to the beneficiary; parties must agree on and trust the organiser’s stated target.",
        ),
        links({
          title: "Risk and security boundaries",
          href: "/docs/security",
        }),
      ),
    ],
  },
  {
    slug: "protocol",
    title: "Protocol architecture",
    group: "Protocol",
    description:
      "How the browser, Zama, the token and Ppay’s two independent escrows fit together.",
    sections: [
      section(
        "components",
        "Components and responsibilities",
        table(
          ["Component", "Responsibility"],
          [
            [
              "Next.js application",
              "Wallet connection, browser encryption, link creation, contract reads and transaction prompts.",
            ],
            [
              "PpayEscrow",
              "Batch funding, claim authorization, expiry recovery and proof-gated settlement.",
            ],
            [
              "PpayCollect",
              "Fixed-target collections, encrypted accounting, outcome verification, aggregate withdrawal and individual refunds.",
            ],
            [
              "ERC-7984 cUSDCMock",
              "Confidential balances, operator permissions and confidential transfers.",
            ],
            [
              "Zama FHE stack",
              "Encrypted computation, access control, authorised private decryption and signed public proofs.",
            ],
            [
              "BNB Smart Chain testnet",
              "Public contract state, transactions, events and proof verification.",
            ],
          ],
        ),
        p(
          "The app has no database holding recipients, private link keys or balances. Contracts and events are the source of truth. Public RPC services provide reads and discovery; wallets sign transactions.",
        ),
      ),
      section(
        "send",
        "Send: from encrypted input to claim",
        flow(
          {
            title: "Sender browser",
            description: "Encrypt amounts and generate claim authorities",
          },
          {
            title: "PpayEscrow",
            description: "Validate encrypted inputs and fund allocations",
          },
          {
            title: "Zama proof",
            description: "Verify funding and transfer completion",
          },
          {
            title: "Recipient",
            description: "Claim to own wallet; reveal authorised amount",
          },
        ),
        steps(
          "The browser creates separate claim-authority keys and encrypted amount inputs bound to the escrow and sender.",
          "PpayEscrow validates inputs using FHE.fromExternal, checks bounds and adds the requested batch total using a wider encrypted integer.",
          "The escrow requests confidentialTransferFrom. It verifies that the actual transfer equals the valid requested total before funding is finalized.",
          "A recipient uses the link authority to sign an EIP-712 claim bound to the destination, chain, payment ID, escrow, nonce and expiry.",
          "The transfer moves cUSDC to the locked destination. The escrow subtracts the actual amount and verifies a signed completion result. Incomplete transfers preserve only the unpaid remainder.",
        ),
        links(
          {
            title: "PpayEscrow.sol",
            href:
              source + "/blob/main/packages/contracts/contracts/PpayEscrow.sol",
          },
          {
            title: "Detailed escrow state machine",
            href: source + "/blob/main/docs/escrow.md",
          },
        ),
      ),
      section(
        "collect",
        "Collect: encrypted conditional funding",
        flow(
          { title: "Contributors", description: "Submit encrypted amounts" },
          {
            title: "PpayCollect",
            description: "Credit actual transfers and sum privately",
          },
          {
            title: "Fixed deadline",
            description: "Compare target and sum; verify signed decision",
          },
          {
            title: "Outcome",
            description: "Beneficiary payout or individual refunds",
          },
        ),
        steps(
          "The beneficiary creates the collection with an encrypted target and public deadline; ID is derived from its address and salt.",
          "Each contribution checks input validity and capacity, requests an ERC-7984 transfer and adds the actual encrypted return to private credit and aggregate.",
          "At the deadline, close computes the encrypted target-validity check and comparison using FHE.ge. Only the resulting boolean is publicly decryptable.",
          "Anyone can submit the KMS-signed proof. Success enables aggregate payout; failure enables individual refunds. With no proof finalized in seven days, anyone can open refunds.",
          "Payout/refund attempts use locked destinations and unpaid balances. A completion proof is required before another attempt.",
        ),
        links(
          {
            title: "PpayCollect.sol",
            href:
              source +
              "/blob/main/packages/contracts/contracts/PpayCollect.sol",
          },
          {
            title: "Detailed collection state machine",
            href: source + "/blob/main/docs/collect.md",
          },
        ),
      ),
      section(
        "limits",
        "Protocol constraints",
        table(
          ["Constraint", "Value or behaviour"],
          [
            ["Send batch size", "1–10 payments"],
            [
              "Individual amount / collection target",
              "Positive; up to 1,000,000 mock cUSDC",
            ],
            [
              "Collection window",
              "Maximum 30 days; UI offers a five-minute test window",
            ],
            [
              "Unresolved outcome",
              "Refunds may open seven days after the deadline",
            ],
            [
              "Token assumption",
              "ERC-7984 returns actual encrypted transfer and grants caller access to result",
            ],
            [
              "Custody",
              "Immutable testnet token, separate escrows, no privileged owner withdrawal",
            ],
          ],
        ),
        p(
          "The application avoids early collection threshold queries. Public status and the signed outcome do not expose a changing progress value. Both contracts use the same official mock token but track separate liabilities.",
        ),
      ),
    ],
  },
  {
    slug: "contracts",
    title: "Contracts and testnet evidence",
    group: "Protocol",
    description:
      "Verify deployed code, real transactions and independent wallet tests.",
    sections: [
      section(
        "deployments",
        "Deployed contracts",
        links(
          {
            title: "Payment escrow · BSC testnet",
            href: explorer + "/address/" + escrow,
            description: escrow,
          },
          {
            title: "Payment escrow · exact source match",
            href: "https://repo.sourcify.dev/97/" + escrow,
          },
          {
            title: "Collection escrow · BSC testnet",
            href: explorer + "/address/" + collect,
            description: collect,
          },
          {
            title: "Collection escrow · exact source match",
            href: "https://repo.sourcify.dev/97/" + collect,
          },
          {
            title: "Confidential mock cUSDC",
            href: explorer + "/address/" + cUSDC,
            description: cUSDC,
          },
          {
            title: "Ordinary mock USDC",
            href: explorer + "/address/" + usdc,
            description: usdc,
          },
        ),
        p(
          "Both Ppay contracts were compiled with Solidity 0.8.28 and independently verified by Sourcify with exact creation and runtime bytecode matches. These are testnet contracts, not mainnet deployments.",
        ),
      ),
      section(
        "payment-evidence",
        "Send and Claim evidence",
        p(
          "A three-allocation rehearsal verified funding, independent claims by two wallets, denied cross-recipient decryption, rejected repeat claims and recovered an expired third payment. A separate browser walkthrough used two protected claim links and recorded ten real transactions.",
        ),
        links(
          {
            title: "Verified batch funding",
            href: tx(
              "0xf6a570a592e7a99976af2870a40df0a505545072274a1f0ab6f7fc5d45183c04",
            ),
          },
          {
            title: "Recipient A verified settlement",
            href: tx(
              "0x999e22891dfdda8775e99a912fd280b73afbcacdeab2a0cd4ded02944ea6394d",
            ),
          },
          {
            title: "Recipient B verified settlement",
            href: tx(
              "0xf77884710aa763577d36c5e7f685ffcc4c24debb06efa959f9ddd3b7716a0052",
            ),
          },
          {
            title: "Expired allocation recovery",
            href: tx(
              "0xa326c0fa4e3abf6f737962264561a28bbf8e7b9102dd939e7903572af2fa9889",
            ),
          },
          {
            title: "Payment walkthrough evidence file",
            href:
              source + "/blob/main/packages/config/browser-video-testnet.json",
          },
        ),
      ),
      section(
        "collect-evidence",
        "Collect evidence",
        p(
          "Two separate wallets contributed to two collections. The successful pool delivered 0.70 mock cUSDC; the unsuccessful pool returned both individual credits (0.10 and 0.20). Unauthorised decryption was rejected. A separate browser rehearsal created another pool, accepted 0.03 and 0.07 cUSDC from independent wallets, and paid the 0.10 aggregate after the deadline.",
        ),
        p(
          "These synthetic test amounts are voluntarily disclosed for reproducibility. They were not published in plaintext in the confidential onchain transfer calls.",
        ),
        links(
          { title: "Successful collection", href: "/collect/" + paidId },
          {
            title: "Verified successful outcome",
            href: tx(
              "0x12d16b40d1b8aa1b3404ff23ca2dab31d0a397e5cfecb3088ab3ca3c7f5de6ce",
            ),
          },
          {
            title: "Verified aggregate payout",
            href: tx(
              "0xb312d5fd3131c978113cdb761f15fe41e4f8b14666763eb1c5eddfe9487fc8ae",
            ),
          },
          { title: "Unsuccessful collection", href: "/collect/" + failedId },
          {
            title: "Verified refund A",
            href: tx(
              "0x89ff95a1d862f04d39ba590bf34cdf6f7b84610141b0d63749c90687d3b279ac",
            ),
          },
          {
            title: "Verified refund B",
            href: tx(
              "0x4e100e58db0696b03a94c360a6fe7f9d6901cbce9df65484d9809c8280b9a61b",
            ),
          },
          {
            title: "Independent browser payout",
            href: tx(
              "0x4af053f328a7ce4a39f1e72a17a4fc840d508cabd426c6f4ca3a480e884b747e",
            ),
          },
          {
            title: "19-transaction collection rehearsal",
            href:
              source +
              "/blob/main/packages/config/collect-rehearsal-testnet.json",
          },
          {
            title: "7-transaction browser rehearsal",
            href:
              source +
              "/blob/main/packages/config/browser-collect-testnet.json",
          },
        ),
      ),
      section(
        "tests",
        "What has been tested",
        list(
          "Local contract checks: encrypted permissions, invalid inputs, partial transfers, replay resistance, expiry and unresolved-proof refunds.",
          "Link cryptography: ordinary and protected link round trips, incorrect unlock codes and tamper detection.",
          "Browser checks: public status, wallet selection, responsive layout, collection reviews, claim validation, protected credential isolation and provider-outage handling.",
          "Real testnet rehearsals: separate payer, recipient, beneficiary and contributor accounts; authorised credit decryption, signed decisions, settlement and refunds.",
        ),
        links(
          { title: "Public repository", href: source },
          { title: "Continuous integration", href: source + "/actions" },
          { title: "Reproduce the tests", href: "/docs/developers#tests" },
        ),
      ),
    ],
  },
  {
    slug: "security",
    title: "Security, risks and fees",
    group: "Protocol",
    description:
      "Trust assumptions, practical limitations and mainnet requirements.",
    sections: [
      section(
        "guardrails",
        "What the contracts enforce",
        list(
          "The token is fixed. The sender needs operator permission to fund; a collection cannot change beneficiary, target or deadline.",
          "Requests are bounded and credits reflect actual token transfers, not requests.",
          "A Send link authority binds the receiving wallet and expiry. Other link authorities cannot redeem that allocation.",
          "A collection outcome requires a signed proof after the deadline. Refunds are independent; the organiser has no discretionary withdrawal from a failed pool.",
          "A transfer in progress is locked to its intended destination. Verification and unpaid-remainder accounting prevent repeated payouts.",
        ),
      ),
      section(
        "risk",
        "What can go wrong",
        table(
          ["Risk", "What it means"],
          [
            [
              "Wallet compromise",
              "Anyone controlling a wallet can act as that wallet. Ppay cannot recover wallet credentials.",
            ],
            [
              "Link disclosure",
              "A standard claim link is a bearer credential. Protected links require their unlock code but do not verify identity.",
            ],
            [
              "Public inference",
              "Conversions, timing, wallet relationships, known contributions or small collections can reveal information indirectly.",
            ],
            [
              "Private target",
              "Contributors cannot independently check the organiser’s stated target before funding. Agree on it first.",
            ],
            [
              "Network outage",
              "RPC, wallet, relayer or KMS delays can leave transactions pending. A collection timeout opens refunds, but transfers still need the network.",
            ],
            [
              "Token or contract faults",
              "The escrow relies on actual encrypted transfer returns, Zama access control and proof security. No independent production audit is complete.",
            ],
          ],
        ),
        note(
          "Testnet only",
          "Do not deposit real funds. Source verification proves code correspondence, not that the contract has passed an independent audit.",
          "warning",
        ),
      ),
      section(
        "fees",
        "Fees and gas",
        p(
          "The current testnet contracts do not charge a separate Ppay service fee. Wallets pay testnet gas for operator approvals, token shielding, funding, claims, collection actions, refunds and proof finalization. Gas varies by transaction and network. The mock assets have no monetary value.",
        ),
        p(
          "A real three-payment batch funding transaction used 1,823,703 gas before its separate funding-proof transaction. Larger funding estimates are recorded in the repository; estimates are not executed mainnet fee quotes.",
        ),
        links({
          title: "Recorded gas estimates",
          href: source + "/blob/main/packages/config/batch-estimates.json",
        }),
      ),
      section(
        "mainnet",
        "Path to mainnet",
        steps(
          "Confirm supported production Zama configuration and a verified redeemable confidential stablecoin; disable test minting.",
          "Audit both escrows, token behavior, browser credential handling and permissions. Expand invariant, adversarial and production-scale tests.",
          "Define monitoring, incident response, user recovery and reliable RPC/relayer infrastructure. Test interrupted flows, wallet compatibility and fees.",
          "Review legal and compliance requirements for the intended market. Only then deploy and verify production contracts.",
        ),
        p(
          "Mainnet deployment is intentionally not enabled. Selective collection target disclosure and a separately verifiable public-target option are possible future improvements, not implemented features.",
        ),
      ),
    ],
  },
  {
    slug: "developers",
    title: "Build and integrate",
    group: "Developers",
    description:
      "Run the source locally, configure the app and reproduce protocol and browser tests.",
    sections: [
      section(
        "setup",
        "Run locally",
        p(
          "Requirements: Node.js 22 or later, npm and internet access to BSC testnet and Zama’s relayer. The repository contains the web application, contracts, scripts and evidence. An installed compatible wallet is enough to try it; a Reown project ID is optional for WalletConnect.",
        ),
        code(
          "git clone https://github.com/Mrgtee/ppay.git\ncd ppay\nnpm ci\nnpm run dev",
        ),
        p(
          "Open http://localhost:3000. The app defaults to the verified testnet deployments. The Vercel project uses apps/web as its root directory.",
        ),
        links({ title: "GitHub repository", href: source }),
      ),
      section(
        "env",
        "Configuration",
        p(
          "The example environment file lists supported configuration. Put browser-visible configuration in apps/web/.env.local if required. No secret is needed to browse the app or inspect public proofs.",
        ),
        table(
          ["Variable", "Purpose"],
          [
            [
              "NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID",
              "Optional public Reown project ID; configure allowed origins.",
            ],
            [
              "NEXT_PUBLIC_BSC_RPC",
              "Optional browser-accessible BSC testnet RPC.",
            ],
            ["NEXT_PUBLIC_BSC_LOG_RPC", "Optional public event-history RPC."],
            [
              "NEXT_PUBLIC_ESCROW_ADDRESS / NEXT_PUBLIC_ESCROW_START_BLOCK",
              "Optional payment deployment and associated event start block.",
            ],
            ["BSC_TESTNET_RPC", "Optional RPC for CLI scripts."],
            [
              "PPAY_DEPLOYER_PRIVATE_KEY",
              "Dedicated testnet CLI signer only. Never put it in browser variables or source control.",
            ],
            [
              "PPAY_TEST_WALLETS_FILE",
              "Local dedicated test wallet fixture for rehearsal scripts; not included in the repository.",
            ],
          ],
        ),
        p(
          "Collect uses the checked-in verified deployment manifest. Run npm run sync:abi after compiling contracts to regenerate ABIs. Do not change deployed contract data without verifying chain, token and address.",
        ),
        links(
          {
            title: "Environment example",
            href: source + "/blob/main/.env.example",
          },
          {
            title: "Network integration",
            href: source + "/blob/main/docs/integration.md",
          },
        ),
      ),
      section(
        "tests",
        "Build and test",
        code(
          "npm run preflight\nnpm run compile\nnpm test\nnpm run test:links\nnpm run test:operator\nnpm run typecheck\nnpm run build\nnpx playwright install chromium\nnpm run test:browser -w @ppay/web",
        ),
        p(
          "Hardhat runs the local FHE test backend. Local tests validate state transitions and access permissions but do not by themselves prove real-network integration. Separate real-testnet scripts exercise both escrows and independent browser wallets, with transaction manifests saved as evidence.",
        ),
        p(
          "Set PPAY_LIVE_PROOF=1 when running browser tests to read actual public testnet data instead of deterministic proof fixtures. Deployment and rehearsal scripts require dedicated test accounts and reject mainnet.",
        ),
        links(
          {
            title: "Contract tests",
            href: source + "/tree/main/packages/contracts/test",
          },
          {
            title: "Browser tests",
            href: source + "/tree/main/apps/web/tests",
          },
          {
            title: "Testnet evidence",
            href: source + "/tree/main/packages/config",
          },
        ),
      ),
      section(
        "structure",
        "Repository structure",
        table(
          ["Path", "Contents"],
          [
            [
              "apps/web/app",
              "Send, Collect, Claim, Wallet, Activity and Docs routes.",
            ],
            [
              "apps/web/components",
              "Product flows, wallet connection and documentation navigation.",
            ],
            [
              "apps/web/lib",
              "Zama integration, ABI, deployment settings, link and receipt cryptography and docs content.",
            ],
            [
              "packages/contracts",
              "Solidity contracts, Hardhat configuration and tests.",
            ],
            [
              "packages/config",
              "Public deployment and testnet evidence manifests.",
            ],
            ["scripts", "Compilation, preflight, deployment and rehearsals."],
            ["docs", "Technical design, security and verification notes."],
          ],
        ),
        p(
          "Review the Solidity interfaces and generated ABI before integrating directly. Wallet permissions and proof verification are required parts of the protocol.",
        ),
      ),
    ],
  },
  {
    slug: "faq",
    title: "FAQ and troubleshooting",
    group: "Developers",
    description: "Practical answers to common issues when using Ppay.",
    sections: [
      section(
        "wallets",
        "Wallet and network",
        table(
          ["Question", "Answer"],
          [
            [
              "Why won’t my wallet connect?",
              "Check the extension or WalletConnect session. Disconnect and reconnect the intended wallet; switch to BSC testnet.",
            ],
            [
              "Why is it asking for BNB?",
              "Transactions need tBNB for gas even when transferring cUSDC. Recipients also need tBNB.",
            ],
            [
              "Do I need a recovery phrase or private key?",
              "No. Never share it. Normal wallet connection, signatures and confirmations are sufficient.",
            ],
            [
              "Can I use real USDC?",
              "No. Ppay currently supports only the official testnet mock token.",
            ],
          ],
        ),
      ),
      section(
        "payment-questions",
        "Payments and claims",
        table(
          ["Question", "Answer"],
          [
            [
              "Why are my links not ready?",
              "Funding must be verified using the signed result. Resume the pending batch or look it up in Activity instead of funding again.",
            ],
            [
              "Can I retrieve a lost claim link?",
              "Ppay cannot reconstruct the key. The original payer can recover an unused allocation after expiry.",
            ],
            [
              "Can someone else claim my link?",
              "Anyone holding a standard link can claim it. Protected links also need a separate code.",
            ],
            [
              "Why does settlement say incomplete?",
              "The token did not transfer the entire allocation. Verify the result and retry only the unpaid remainder.",
            ],
          ],
        ),
      ),
      section(
        "collections",
        "Collections",
        table(
          ["Question", "Answer"],
          [
            [
              "Can I change the target or deadline?",
              "No. Target, beneficiary and deadline are fixed at creation.",
            ],
            [
              "Can contributors see target or progress?",
              "Only the beneficiary may reveal the target. The aggregate is not public, and there is no live progress bar.",
            ],
            [
              "Who closes a collection?",
              "Any connected wallet can close and finalize the result after deadline. The beneficiary withdraws on success; contributors recover on failure.",
            ],
            [
              "What if the proof network is unavailable?",
              "Retry verification. If no outcome is finalized within seven days, anyone can open refunds. Refund completion still depends on the network.",
            ],
          ],
        ),
      ),
      section(
        "proofs",
        "Proofs and interruptions",
        table(
          ["Question", "Answer"],
          [
            [
              "Is a transaction hash proof the amount moved?",
              "Not alone. Check the signed funding, payout or refund completion result and reveal authorised credit if needed.",
            ],
            [
              "Why can I not reveal an amount?",
              "The connected wallet or link key must be authorised to decrypt that handle. Relayer or RPC delays may require retrying later.",
            ],
            [
              "Are transactions anonymous?",
              "No. Amounts are confidential, but addresses and other metadata stay public.",
            ],
          ],
        ),
        links(
          { title: "Support and privacy help", href: "/help" },
          { title: "Project updates", href: "https://x.com/ppaybnb" },
          {
            title: "Report reproducible issues on GitHub",
            href: source + "/issues",
          },
        ),
      ),
    ],
  },
];
export const docGroups = [...new Set(docs.map((doc) => doc.group))];
export const docHref = (slug: string) => (slug ? "/docs/" + slug : "/docs");
