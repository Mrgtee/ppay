# Ppay

**Pay anyone privately**

[Open Ppay](https://ppay-blond.vercel.app) · [Verified escrow source](https://repo.sourcify.dev/97/0x8E2eBBD406127B76FfE61bb2624a2d536a5697FE) · [Production verification](docs/production-verification.md)

Ppay lets a small team send stablecoin payments without collecting everyone's wallet address first. A sender funds a link, sends it privately, and the recipient chooses a wallet when claiming. For a team payout, the sender prepares several amounts in a single batch. Each person receives a separate link.

Paying contributors through ordinary blockchain transfers publishes the individual amounts. We use Zama's fully homomorphic encryption (FHE) so the smart contract can add, compare and settle payments without exposing those amounts.

Ppay is built for the **Zama Confidential Onchain Finance** track of the BNB Chain Privacy Hackathon. It uses real BNB Smart Chain testnet transactions and mock tokens. No real money is required.

## Try it

Open [ppay-blond.vercel.app](https://ppay-blond.vercel.app). The public landing page explains the product; **Open app** takes you to the payment workspace with Send, Activity, Wallet and Help. The interface uses a light appearance throughout, with a compact floating header that hides on upward scrolling and returns on downward scrolling. The public app runs on BSC testnet, so use testnet tokens only. No existing wallet addresses from recipients are needed before funding a link.

### Prepare a testnet wallet

1. Select **Connect wallet** and choose Rainbow, MetaMask, Rabby, Trust Wallet, or another compatible wallet through WalletConnect. On desktop, you can scan the WalletConnect QR code with a mobile wallet. Use BNB Smart Chain testnet (chain ID 97); the chosen wallet must support this network.
2. Obtain free tBNB for transaction fees using a [BNB Chain testnet faucet](https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/).
3. Mint mock USDC and shield the amount you want to use into cUSDCMock. Shielding is a public conversion; individual confidential transfers are encrypted.
4. Reveal the confidential balance if needed. A wallet signature authorizes permitted decryption.

### Create a payment

1. Open **Send**. Choose a single payment or multiple payments.
2. Enter the amounts and choose an expiry. For multiple recipients, enter individual rows or import a CSV with the columns `label,amount`.
3. Review the total and fund. Your wallet may ask for a short-lived operator approval, the funding transaction and a final funding verification.
4. Copy each link or show its QR code once funding has been verified. Standard links are bearer credentials. For extra protection, enable a separate high-entropy unlock code and share it apart from the link.
5. Keep the tab open until you have saved the links. Ppay's server never stores their private credentials.

### Claim and recover

The recipient opens the original link, enters the unlock code if protected, reveals their amount, connects a receiving wallet and claims. Once the encrypted transfer result is verified, the payment is marked as claimed. A link can only pay once.

An unclaimed payment can be recovered by its original payer after expiry in **Activity**. A transfer still waiting for proof can be resumed there; do not fund or claim a second time just because verification is slow. A payer or receiving wallet can download a signed receipt for a final payment. It includes the voluntarily revealed amount and a signature by that wallet; it is not a public cryptographic proof of the amount.

## What stays private?

| Information | Visibility |
| --- | --- |
| Payment amount | Sender and the holder of that link; the recipient can decrypt their own received amount |
| Batch amount | Sender and contract computation, not the other recipients |
| Confidential balance | Wallet owner and authorized token computation |
| Optional note | Encrypted in the link; readable by its intended holder |
| Wallet addresses, transaction timing, fees, batch size | Public |
| Funding or settlement result | Public success/failure bit; not the amount |
| Link keys and unlock codes | Processed locally in the browser, never sent to Ppay's server |

The link credential is a bearer secret, not an identity check. Anyone holding an unprotected link can claim it; anyone with both a protected link and its unlock code can claim it. We do not promise anonymous transactions or hide public wallet metadata.

## How it works

```mermaid
flowchart LR
    A[Sender browser] -->|Encrypted allocations| B[Ppay escrow]
    B -->|Encrypted aggregate| C[ERC-7984 cUSDCMock]
    C -->|Actual transferred handle| B
    B -->|Boolean funding check| D[Zama KMS proof]
    D -->|Verified result| B
    A -->|Private link| E[Recipient browser]
    E -->|EIP-712 signature and wallet| B
    B -->|Confidential transfer| C
    C -->|Received balance| E
```

**Confidential batch funding.** The contract sums amounts as encrypted 128-bit integers and validates them before narrowing to the supported token amount. A single encrypted transfer funds the batch. The returned amount must match the requested total and the signed KMS result must confirm it before any claim is possible.

**Separate claims.** Each link uses a fresh signing authority. Its signature binds the payment ID, chain, escrow, receiving wallet, nonce and deadline. The escrow locks the destination when a claim begins, and refuses any second transfer while the proof is pending.

**Verified settlement and recovery.** A successful transaction receipt does not necessarily mean funds moved. ERC-7984 may return an encrypted zero on insufficient balance. Ppay reads and verifies the actual transfer outcome. If only part was transferred, the unpaid remainder stays reserved for the same destination.

See [escrow design](docs/escrow.md) and [network integration](docs/integration.md) for the details and trust assumptions.

## Real BSC testnet evidence

| Item | Result |
| --- | --- |
| Network | BNB Smart Chain testnet (97) |
| PpayEscrow | [0x8E2eBBD406127B76FfE61bb2624a2d536a5697FE](https://testnet.bscscan.com/address/0x8E2eBBD406127B76FfE61bb2624a2d536a5697FE) |
| Confidential test asset | [cUSDCMock](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) |
| Contract deployment | [Transaction](https://testnet.bscscan.com/tx/0x7d451113a67679d304073014d142f9d6c542d4d082644c1fb2e468f4f05c7a52) |
| Source verification | [Sourcify exact creation and runtime match](https://repo.sourcify.dev/97/0x8E2eBBD406127B76FfE61bb2624a2d536a5697FE) |
| Three different payment amounts funded | [Fund](https://testnet.bscscan.com/tx/0x2bbf28a6cd76083a7034ebd18147273a1fb60bb02e11af56657b1b9896852281) · [Verify](https://testnet.bscscan.com/tx/0x94b3468daf9048cbee7984d1440fd1cf915ccc7f265f969a9b646eaa0649b9f0) |
| Recipient 1 payout verified | [Transaction](https://testnet.bscscan.com/tx/0xe06ac6e90d77260cf9a1adc40f8bd39e12c56e90b7d394ff8d5a21de68364297) |
| Recipient 2 payout verified | [Transaction](https://testnet.bscscan.com/tx/0xc656222324a19037e84ed79d73acd11449b2753800c357c549a0301fe74ca683) |
| Expired payment recovered | [Transaction](https://testnet.bscscan.com/tx/0xa326c0fa4e3abf6f737962264561a28bbf8e7b9102dd939e7903572af2fa9889) |
| Privacy and replay | Cross-recipient decryption denied; both repeat-claim calls rejected |

The [deployment manifest](packages/config/bsc-testnet.json) records the runtime bytecode hash, compiler version and deployment transaction. The [testnet rehearsal](packages/config/rehearsal-testnet.json) records all 13 transactions, observed gas usage and synthetic test amounts. These amounts are disclosed in the evidence file so reviewers can reproduce the checks, not in the encrypted onchain payment calls.

The real browser standard-link flow created and claimed a 0.23 cUSDC payment through the same onchain escrow: [funded](https://testnet.bscscan.com/tx/0xbb688e3440c2203b57c21dd8ea244df1794e90bf2c34c5965ed2e27525914dcd), [settlement confirmed](https://testnet.bscscan.com/tx/0x2151d3219f18ac3f1606cf40040aa32ac88ce937573a79b0a446ec895bb72594). The protected link was funded and claimed separately after its correct unlock code was supplied: [settlement confirmed](https://testnet.bscscan.com/tx/0x0c8656a6bcf731ea595be02109cda638f3ff1be1d14d9a00df5625c79e5ea375).

To inspect a completed payment in the application without connecting a wallet, paste this public payment ID in **Activity**:

`0xdc77686ba38093c291c47bac2b5b1e797ec8141b4e339e387af6b0aa07e3f153`

The app shows its onchain status and leaves the amount hidden.

### Batch performance

A real three-row funding transaction consumed 1,823,703 gas, excluding its separate proof finalization. Five-row and ten-row funding estimated 2,483,128 and 4,175,223 gas respectively using real encrypted inputs on BSC testnet. The latter two figures are read-only estimates, not executed payments. [Estimation output](packages/config/batch-estimates.json).

## Live sender and recipient verification

We ran two separate end-to-end payment journeys on the public Vercel deployment from distinct testnet accounts. Each payment was 0.23 mock cUSDC. Both senders and recipients independently looked up and decrypted the claimed amount; the recipients downloaded signed receipts. The protected link also rejected an incorrect unlock code and revealed its private note only after the correct code was supplied.

| Public workflow | Settlement proof |
| --- | --- |
| Standard link | [BSC testnet transaction](https://testnet.bscscan.com/tx/0x68bb26ef93294d19ca3caa45cd5d578d86cd8e1bea4808e91f86c5852cfb4634) |
| Protected link | [BSC testnet transaction](https://testnet.bscscan.com/tx/0x01b222debd3a862d8e33eec678df119bae6a0ee9b320e28bb6306a80abf3b64e) |

All 12 transaction receipts succeeded, and direct reads of the verified escrow confirmed the funded batches and claimed payments. All seven browser checks passed against the public site. These browser tests used dedicated independent testnet wallet accounts through a restricted EIP-1193 test adapter, with real onchain transactions and Zama encryption/decryption.

The RainbowKit integration was tested separately against real BSC testnet transactions. Two independent browser wallets funded and claimed 0.23 mock cUSDC, then independently revealed the amount in Activity and verified the recipient's signed receipt. [Wallet picker rehearsal](packages/config/browser-wallet-picker-testnet.json). An independent WalletConnect client also paired through the real relay and signed a Zama decryption permit to reveal a previously settled payment; no additional transfer was needed. [WalletConnect evidence](packages/config/walletconnect-testnet.json). These checks verify the selector and relay integration, not every individual wallet's network support.

See the [full production verification](docs/production-verification.md) and [GitHub CI checks](https://github.com/Mrgtee/ppay/actions/runs/52885430996). No mainnet funds were used.

## How to run

Requirements: Node.js 22 or newer (developed with Node 24), npm, a compatible wallet extension, mobile wallet, or WalletConnect-compatible wallet and internet access to BSC testnet and the Zama relayer.

From the repository root:

```bash
npm ci
npm run preflight
npm run compile
npm test
npm run test:links
npm run typecheck
npm run build
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The web app defaults to the verified BSC testnet escrow; no keys or paid API credentials are needed to open the site.

For browser tests, build the app first, install Chromium with `npx playwright install chromium` (Linux CI can use `--with-deps`), then run:

```bash
npm run test:browser -w @ppay/web
```

### Configuration

The file `.env.example` documents inputs. Do not commit secret files. For WalletConnect, copy the example values you need into `apps/web/.env.local` and set your own public project ID from the Reown dashboard. Allowlist your deployment and local development origins in the dashboard. Without a project ID, Ppay offers installed-wallet selection instead of a WalletConnect QR code.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | Public Reown project ID for the RainbowKit wallet picker and WalletConnect relay. Optional for installed wallets. |
| `NEXT_PUBLIC_BSC_RPC` | Optional public BSC testnet RPC URL. Defaults to the BNB Chain public RPC. |
| `NEXT_PUBLIC_BSC_LOG_RPC` | Optional public RPC for event history. Defaults to the BSC testnet PublicNode RPC. |
| `NEXT_PUBLIC_ESCROW_ADDRESS` | Optional replacement testnet contract address. Defaults to the tracked deployment. |
| `NEXT_PUBLIC_ESCROW_START_BLOCK` | Deployment block for activity discovery. Change together with the address. |
| `BSC_TESTNET_RPC` | Optional RPC override for test and deployment scripts. |
| `PPAY_DEPLOYER_PRIVATE_KEY` | Dedicated testnet signer for deployment scripts only. Not needed by the browser. |

The web app uses Next.js, TypeScript, Viem, Wagmi, RainbowKit and Zama's browser SDK. The Solidity workspace uses Hardhat and the pinned Zama FHE library. A database is not needed: escrow state and public events are the source of truth. See `apps/web`, `packages/contracts` and `packages/config`.

## Tests and limitations

Eight local contract tests verify allocation isolation, funding failure, wrong signatures, proof replay, partial transfers and expiry recovery. The real network rehearsal separately proves the Zama SDK and onchain KMS verification. Thirteen browser checks cover explicit wallet selection, separate landing and workspace navigation, light-only appearance, directional navigation, scroll reveals, reduced motion, six routes at 360, 768 and 1440 px, payment review, input validation, CSV import and protected-link credential isolation. Four cryptography tests cover normal and protected link round-trips, incorrect unlock codes, wrong payment IDs and tampered ciphertext. The live browser rehearsal uses a dedicated test-wallet interface, not fabricated transactions. The protected payment was looked up again in Activity, its authorized amount decrypted, and the downloaded receipt signature verified without another payment. The production dependency audit reported no vulnerabilities at the time of testing; this is not a substitute for an independent security audit. [Standard link evidence](packages/config/browser-testnet.json) · [Protected link evidence](packages/config/browser-protected-testnet.json).

This is a working testnet build, not an audited mainnet financial product. The application depends on Zama's testnet relayer and BSC RPC availability. Remote wallet pairing also depends on WalletConnect relay availability and the chosen wallet’s BSC testnet support. The initial asset is cUSDCMock, not real USDC. Recipient wallets need gas. Public activity discovery is paged; a payment ID can also be looked up directly. A link lost before it is shared is not recoverable from the server, although the sender can recover the allocation after expiry.

The next production steps are independent contract audit, repeated larger-batch execution and performance testing, improved wallet coverage, operations and legal review. No arbitrary owner withdrawal exists in the deployed escrow.
