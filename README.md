# Ppay

**Send and collect privately**

[Live app](https://www.ppay.fun) · [Documentation](https://www.ppay.fun/docs) · [Watch the walkthrough](https://youtu.be/5LOUTOlXbMY) · [Ppay on X](https://x.com/ppaybnb) · [Verified payment contract](https://repo.sourcify.dev/97/0x8E2eBBD406127B76FfE61bb2624a2d536a5697FE) · [Testnet evidence](#testnet-evidence)

Ppay is a decentralised stablecoin payment application for sending and collecting funds without exposing individual payment amounts on a public blockchain.

**Send**: Fund one payment or a batch of individual allocations and share a separate claim link with each recipient. Each recipient chooses their own receiving wallet, and the original payer can recover unclaimed funds after expiry.

**Collect**: Several people or organisations can fund a shared goal through one link. For example, DAOs co-funding a security audit can contribute according to their own budgets without showing their individual financial commitments. The contract holds confidential tokens, compares the encrypted pool against an encrypted target at a fixed deadline, and either releases the pool to the beneficiary or enables individual refunds.

Both flows use Zama's fully homomorphic encryption (FHE) to compute over encrypted data rather than hiding plaintext values in the interface. The blockchain records transactions and enforceable outcomes, without making the individual amounts public.

Built for the **Zama Confidential Onchain Finance** track of the BNB Chain Privacy Hackathon. Ppay runs on BNB Smart Chain testnet with mock USDC. No real money is required.

## Documentation

The [documentation hub](https://www.ppay.fun/docs) explains Ppay step by step, with user guides for Send, Claim, Collect and Wallet; confidentiality and protocol architecture; contract addresses and evidence; risks, fees, local setup and troubleshooting. It is searchable, works on mobile and is maintained in the application source at `apps/web/lib/docs-content.ts`.

## Try Ppay

The home page and payment workspace display public settlement events read from the escrow contract. The feed refreshes every minute, checks completed transfers in a bounded recent block window and re-verifies earlier recorded transactions when no recent events are available. It never requests decryption or displays payment amounts, wallet addresses or private link credentials. The interface distinguishes earlier evidence and network unavailability from recent activity.

Watch the [2-minute walkthrough](https://youtu.be/5LOUTOlXbMY), then [inspect the first payment shown in the video](https://www.ppay.fun/activity?payment=0x7d43b668aab22b1d09d44ffedbccc8403935f3e4e1341eb6e8af3cda27205c9f). Select **Look up**. Its status is public, but its amount is hidden. You do not need a wallet for this check.

To send and receive a new payment, use two different testnet wallets:

1. In [Wallet](https://www.ppay.fun/wallet), connect the sender's wallet through RainbowKit or an installed wallet. Switch to BNB Smart Chain testnet (chain ID 97) and get free tBNB from a [testnet faucet](https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/). Mint mock USDC and shield it into confidential cUSDC. You can reveal your balance with a wallet signature.
2. Open **Send**. Enter an amount or choose **Multiple payments** (up to 10 links). You can also import a CSV with columns `label,amount`. Set an expiry, review the batch and fund it. After encrypting the amounts, Ppay requests a fresh 15-minute token operator approval, then funding and final verification.
3. Once funding is verified, copy each link or show its QR code. For extra protection, enable an unlock code and share it separately. Keep the tab open until you have saved all the links.
4. Open a link in a separate browser or device. Unlock it if protected, reveal the amount, connect the recipient's testnet wallet and claim. The recipient also needs tBNB for transaction fees.
5. Use **Activity** to check settlement, reveal amounts as the sender or recipient and download a signed receipt. Unclaimed payments can be recovered by the original sender after expiry.
6. If you need ordinary mock USDC, open **Wallet**, enter an amount to withdraw and acknowledge that the conversion amount will be public. Confirm the withdrawal and its finalization if requested. If interrupted, reopen Wallet and resume the original transaction rather than starting again.

If a transaction is waiting for verification, resume it in Activity instead of creating another payment. A receipt includes a voluntarily decrypted amount; share it only if you intend to disclose it.

### Collect private contributions

1. Prepare mock cUSDC and a little tBNB in **Wallet**, then open [Collect](https://www.ppay.fun/collect).
2. The organiser enters a positive target (up to 1,000,000 mock cUSDC) and a funding window. Their connected wallet becomes the fixed beneficiary. Review and confirm; copy the public collection link.
3. Share the link and the agreed funding purpose with participants. Each contributor opens it in their own browser, connects their own testnet wallet, enters an amount, confirms a fresh 15-minute operator approval after encryption, and submits the confidential contribution. They may contribute more than once. The amount actually credited can be revealed by that wallet, since a token transfer may move less than requested.
4. At the deadline, any connected wallet can close the collection and submit Zama's signed yes/no result. There is no early threshold check or public progress bar.
5. If the target is met, the beneficiary reveals the aggregate and withdraws the confidential pool. Verify the payout onchain. If it fails, contributors return with the wallets they used, request their own refunds, and verify each refund.
6. If nobody can complete the outcome proof within seven days after the deadline, anyone can open individual refunds. A pending payout or refund must be verified before retrying its unpaid remainder.

The target and deadline are fixed at creation. The beneficiary alone can decrypt the target; participants cannot independently verify an organiser's privately stated target before committing. This design removes trust in custody and execution, not in the organiser's description of the funding goal. Use collections where the parties agree on the goal and trust the organiser's declared target. Selective target disclosure or a verifiable public-target option is a future improvement.

## What is confidential?

| Information                      | Who can see or decrypt it?                                                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Individual allocation            | The sender and that link's authorized key. Other link keys cannot decrypt it.                                                                  |
| Batch funding total              | The sender can decrypt the actual funded amount; the contract computes over encrypted values. Other recipients have no batch-total permission. |
| Amount actually received         | The sender and the destination wallet authorized by the escrow.                                                                                |
| Collection target                | Only the beneficiary can decrypt the encrypted target.                                                                                         |
| Individual collection credit     | Only the contributing wallet can reveal its credited cumulative amount.                                                                        |
| Collection aggregate             | The contract computes over ciphertext; only the beneficiary may decrypt the aggregate after a successful outcome.                              |
| Collection outcome               | Public signed boolean at the fixed deadline; payout/refund completion flags are also public.                                                   |
| Confidential token balance       | The wallet owner can reveal their balance; authorized token operations use encrypted state.                                                    |
| Optional link note               | The holder of the standard link, or of both a protected link and its unlock code. It uses browser AES-GCM encryption, not onchain FHE.         |
| Public metadata                  | Wallet and claim-authority addresses, transaction relationships, timing, fees, expiry, batch size and funding/settlement status.               |
| Link secrets                     | Remain in the browser and are shared directly by the sender; Ppay does not store them on a server.                                             |
| Shielding and withdrawal amounts | Public when entering or leaving the confidential token system.                                                                                 |

Ppay offers confidentiality, not anonymity. Collection sizes, contributor addresses, deadlines and outcome flags are observable. A single contributor or colluding participants may infer individual amounts from the successful aggregate or other information. The proof timeout can lead to refunds even if the encrypted target was reached but not verified in time. Shielding ordinary tokens exposes the conversion amount, and public metadata may allow observers to infer information. A standard link is a bearer credential: anyone holding it can claim. A protected link requires its separate, randomly generated unlock code. Neither is an identity check. Once an amount is revealed, the person who sees it can choose to disclose it.

## How Zama is used

The [sender's browser](apps/web/components/send-form.tsx) encrypts each amount using the Zama SDK before submitting it to the [escrow contract](packages/contracts/contracts/PpayEscrow.sol). The smart contract uses the FHE library to operate on ciphertext handles. Zama's coprocessors execute the underlying encrypted computations; BSC records and enforces the contract state and permissions.

```mermaid
flowchart LR
    S[Sender browser] -->|Encrypted inputs and proof| E[Ppay escrow]
    E -->|Encrypted aggregate| T[ERC-7984 token]
    T -->|Actual transfer handle| E
    E -->|Encrypted funding or settlement check| K[Zama KMS]
    K -->|Signed boolean result| E
    S -->|Separate claim link| R[Recipient browser]
    R -->|Bound claim signature and wallet| E
    E -->|Confidential transfer| T
```

- **Encrypted funding:** `FHE.fromExternal` validates the input proof. `FHE.gt`, `FHE.le`, `FHE.and` and `FHE.add` check the allocations and sum them in an encrypted 128-bit integer. The escrow requests one ERC-7984 confidential transfer for the valid batch total.
- **Access control:** `FHE.allow` grants the payer and each independently generated claim key access to their respective amounts. The contract and token receive the permissions required for computation. The claimant signs an EIP-712 authorization binding the payment, receiving wallet, chain, contract, nonce and deadline.
- **Verified settlement:** The token returns an encrypted amount actually transferred. The escrow compares funding or the unpaid remainder and makes only the resulting boolean publicly decryptable. `FHE.checkSignatures` verifies the Zama KMS proof before marking funding or settlement complete. An incomplete transfer remains reserved for its locked destination; it cannot be paid twice.

This is why FHE matters here: Ppay is not simply hiding figures in the interface. The contract can validate, fund and settle confidential payments without obtaining plaintext amounts. The security of those computations and authorized decryption depends on Zama's host contracts, coprocessor consensus, access control and threshold KMS, as well as the ERC-7984 token's behavior.

References: [Zama FHE library](https://docs.zama.org/protocol/protocol/overview/library), [coprocessors](https://docs.zama.org/protocol/protocol/overview/coprocessor), [KMS](https://docs.zama.org/protocol/protocol/overview/kms), [ERC-7984](https://docs.openzeppelin.com/confidential-contracts/token).

### Confidential collections

[PpayCollect](packages/contracts/contracts/PpayCollect.sol) is a separate, immutable escrow on the same testnet. It does not change the existing payment contract.

- The creator's target and each contribution enter through `FHE.fromExternal`. The contract bounds each requested input and checks capacity before requesting a transfer. Each private contributor credit and the total increase only by the encrypted **actual** amount returned by the ERC-7984 token.
- The contract's ACL permits the contributing wallet to decrypt its own cumulative credit. No contributor receives the aggregate handle's decryption permission. After the deadline, `FHE.ge(total, target)` and target-validity checks produce one encrypted boolean. Zama's KMS signs the publicly decrypted decision and `FHE.checkSignatures` verifies it against that collection's handle.
- A successful result grants the beneficiary aggregate decryption and fixes the payout destination; a failed result permits each contributor to withdraw their own amount. No privileged owner can move pooled funds. Transfers subtract actual returned amounts and verify the encrypted unpaid remainder. Attempts are bound to the latest proof, preventing replay and double withdrawal.
- The seven-day outcome window prevents unresolved collections from trapping funds indefinitely if the initial proof cannot be completed. Refund and payout transfers still depend on the token and FHE network being available.

See the [escrow state machine and security model](docs/escrow.md) and [collection design](docs/collect.md) for more detail.

## Testnet evidence

| Deployment              | Details                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Chain                   | BNB Smart Chain testnet (97)                                                                                                 |
| PpayEscrow              | [0x8E2eBBD406127B76FfE61bb2624a2d536a5697FE](https://testnet.bscscan.com/address/0x8E2eBBD406127B76FfE61bb2624a2d536a5697FE) |
| Confidential test asset | [cUSDCMock](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78)                                  |
| Underlying test asset   | [USDCMock](https://testnet.bscscan.com/address/0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc)                                   |
| Deployment transaction  | [BscScan](https://testnet.bscscan.com/tx/0x7d451113a67679d304073014d142f9d6c542d4d082644c1fb2e468f4f05c7a52)                 |
| Source                  | [Sourcify exact creation and runtime match](https://repo.sourcify.dev/97/0x8E2eBBD406127B76FfE61bb2624a2d536a5697FE)         |

The recorded walkthrough shows a batch with two different allocations (0.15 and 0.25 mock cUSDC), separate protected links, two independent recipients and the public view. All ten recorded BSC testnet transactions succeeded. The [walkthrough evidence](packages/config/browser-video-testnet.json) contains the full hashes. Verify either recipient directly: [Design payment](https://www.ppay.fun/activity?payment=0x7d43b668aab22b1d09d44ffedbccc8403935f3e4e1341eb6e8af3cda27205c9f) · [Research payment](https://www.ppay.fun/activity?payment=0x1c1488f2058a6a49f3b2435b63afdaa592cd87e17a0fea167e930d298c32a064). [Funding proof](https://testnet.bscscan.com/tx/0xf6a570a592e7a99976af2870a40df0a505545072274a1f0ab6f7fc5d45183c04) · [Design settlement](https://testnet.bscscan.com/tx/0x999e22891dfdda8775e99a912fd280b73afbcacdeab2a0cd4ded02944ea6394d) · [Research settlement](https://testnet.bscscan.com/tx/0xf77884710aa763577d36c5e7f685ffcc4c24debb06efa959f9ddd3b7716a0052). The withdrawal shown in the video is a separate existing transaction.

A real three-recipient batch was funded with different synthetic amounts. Two independent recipients claimed and the third allocation was recovered after expiry. An attempted cross-recipient decryption and repeat claims were rejected.

| Onchain action           | Transaction                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Fund three allocations   | [Funding](https://testnet.bscscan.com/tx/0x2bbf28a6cd76083a7034ebd18147273a1fb60bb02e11af56657b1b9896852281) |
| Verify encrypted funding | [Proof](https://testnet.bscscan.com/tx/0x94b3468daf9048cbee7984d1440fd1cf915ccc7f265f969a9b646eaa0649b9f0)   |
| Recipient 1 settlement   | [Proof](https://testnet.bscscan.com/tx/0xe06ac6e90d77260cf9a1adc40f8bd39e12c56e90b7d394ff8d5a21de68364297)   |
| Recipient 2 settlement   | [Proof](https://testnet.bscscan.com/tx/0xc656222324a19037e84ed79d73acd11449b2753800c357c549a0301fe74ca683)   |
| Expiry recovery          | [Proof](https://testnet.bscscan.com/tx/0xa326c0fa4e3abf6f737962264561a28bbf8e7b9102dd939e7903572af2fa9889)   |

Two separate sender-to-recipient journeys were also executed through the public web application. Both wallets independently revealed their authorized amounts in Activity and verified signed receipts. The protected link rejected a wrong unlock code before the successful claim.

- [Standard link settlement](https://testnet.bscscan.com/tx/0x68bb26ef93294d19ca3caa45cd5d578d86cd8e1bea4808e91f86c5852cfb4634)
- [Protected link settlement](https://testnet.bscscan.com/tx/0x01b222debd3a862d8e33eec678df119bae6a0ee9b320e28bb6306a80abf3b64e)

A recipient also withdrew 0.05 mock cUSDC to ordinary mock USDC through the local application. The finalization prompt was deliberately interrupted, the original request survived a reload, and the app recognized the completed withdrawal. Public events independently confirm the same request ID and exact balance increase. A read-only replay also displayed the correct finalization transaction without sending another payment: [request](https://testnet.bscscan.com/tx/0x5ab5d9ab62e463c8bcd3013efb09fa278ce3fb822d0591baa20b2c91aea419b1) · [finalization](https://testnet.bscscan.com/tx/0xf9ade0636854720ac16b40d3eb907c569db3309669e92ff0e67e3724b07ffb9f) · [report](packages/config/browser-withdrawal-testnet.json).

These tests used separate dedicated testnet accounts and a restricted browser wallet adapter that signed real BSC transactions. RainbowKit wallet selection and WalletConnect relay pairing were tested separately. No mainnet funds were used.

The full [rehearsal manifest](packages/config/rehearsal-testnet.json), [deployment manifest](packages/config/bsc-testnet.json) and [browser verification reports](docs/production-verification.md) contain transaction hashes, observed gas usage and test results. Synthetic test amounts are disclosed in the reports for reproducibility, not by the onchain confidential transfers.

A three-row funding transaction used 1,823,703 gas before proof finalization. Five- and ten-row funding were estimated at 2,483,128 and 4,175,223 gas respectively; these are estimates, not executed batches. [Estimation details](packages/config/batch-estimates.json).

### Collection deployment and proof

| Deployment             | Details                                                                                                                      |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| PpayCollect            | [0x3816b8B383E191C23c321cD7755dAd69B6B32aBa](https://testnet.bscscan.com/address/0x3816b8B383E191C23c321cD7755dAd69B6B32aBa) |
| Deployment transaction | [BscScan](https://testnet.bscscan.com/tx/0x2eab6c10e654d1505243781c114a104e5e8ad3ddc82f4e51d4eb6c075a234770)                 |
| Verified source        | [Sourcify exact creation and runtime match](https://repo.sourcify.dev/97/0x3816b8B383E191C23c321cD7755dAd69B6B32aBa)         |
| Asset                  | Same official mock cUSDC on BNB Smart Chain testnet                                                                          |

Two real collections used separate contributor wallets. The successful pool had a synthetic 0.60 cUSDC target, with contributions of 0.20 and 0.50 cUSDC; the beneficiary received 0.70 cUSDC. The unsuccessful pool had a 2.00 cUSDC target, with contributions of 0.10 and 0.20 cUSDC, both returned to their original wallets. The script verified each actual credited amount and final wallet balances. Cross-contributor and premature beneficiary decryption were denied.

| Action                  | Public proof                                                                                                                                                                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Successful collection   | [Inspect collection](https://www.ppay.fun/collect/0x428419e739b96356f445de5df786dd9e5d42ba84e736408e8c3b7c3a5c48b041) · [KMS outcome](https://testnet.bscscan.com/tx/0x12d16b40d1b8aa1b3404ff23ca2dab31d0a397e5cfecb3088ab3ca3c7f5de6ce) |
| Aggregate payout        | [Verified payout](https://testnet.bscscan.com/tx/0xb312d5fd3131c978113cdb761f15fe41e4f8b14666763eb1c5eddfe9487fc8ae)                                                                                                                     |
| Unsuccessful collection | [Inspect collection](https://www.ppay.fun/collect/0xb300253cfe2032d4b8f4fb514eddb043376aaa6fb4df4872df0dd79ec29aa181) · [KMS outcome](https://testnet.bscscan.com/tx/0x82b9a185630cae18001aa7d6161583bbe8f41510c243385fd5dbc7d12fe37607) |
| Individual refund A     | [Verified refund](https://testnet.bscscan.com/tx/0x89ff95a1d862f04d39ba590bf34cdf6f7b84610141b0d63749c90687d3b279ac)                                                                                                                     |
| Individual refund B     | [Verified refund](https://testnet.bscscan.com/tx/0x4e100e58db0696b03a94c360a6fe7f9d6901cbce9df65484d9809c8280b9a61b)                                                                                                                     |

The [collection deployment](packages/config/collect-bsc-testnet.json) and [testnet rehearsal](packages/config/collect-rehearsal-testnet.json) contain all 19 confirmed testnet transactions, including operator approvals and gas funding. The synthetic figures are disclosed here for reproducibility, not by the confidential onchain transfers. The walkthrough linked above covers Send and Claim; Collect can be tested directly from the application and these proofs.

A separate real-wallet browser rehearsal created a 0.08 cUSDC target through Ppay, accepted 0.03 and 0.07 cUSDC from independent browser sessions, closed the collection after its deadline and verified a 0.10 cUSDC payout. Both contributing wallets also opened the unsuccessful collection and confirmed their own refunded status; the organiser located its collection in onchain history. See the [browser rehearsal evidence](packages/config/browser-collect-testnet.json) and [verified payout](https://testnet.bscscan.com/tx/0x4af053f328a7ce4a39f1e72a17a4fc840d508cabd426c6f4ca3a480e884b747e).

## Run locally

Requirements: Node.js 22 or later (developed with Node 24), npm and internet access to BSC testnet and Zama's relayer. To send or claim you also need a compatible testnet wallet.

```bash
git clone https://github.com/Mrgtee/ppay.git
cd ppay
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The web app defaults to the verified BSC testnet deployment. No paid API key or private key is required to open it.

### Environment variables

The defaults work with an installed wallet. To enable WalletConnect, create a public project ID in Reown, configure authorized origins and set it in `apps/web/.env.local`. The file [.env.example](.env.example) lists all supported configuration. Never commit secrets.

| Variable                               | Purpose                                                                          |
| -------------------------------------- | -------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | Optional public Reown project ID for WalletConnect.                              |
| `NEXT_PUBLIC_BSC_RPC`                  | Optional BSC testnet RPC override.                                               |
| `NEXT_PUBLIC_BSC_LOG_RPC`              | Optional public RPC for event history.                                           |
| `NEXT_PUBLIC_ESCROW_ADDRESS`           | Override the tracked testnet escrow address.                                     |
| `NEXT_PUBLIC_ESCROW_START_BLOCK`       | Change with the escrow address for activity discovery.                           |
| `BSC_TESTNET_RPC`                      | Optional RPC override for network test/deployment scripts.                       |
| `PPAY_DEPLOYER_PRIVATE_KEY`            | Dedicated testnet deployment signer. Server/CLI only; not needed by the web app. |

### Build and test

```bash
npm run preflight
npm run compile
npm test
npm run test:links
npm run test:operator
npm run typecheck
npm run build
npx playwright install chromium
npm run test:browser -w @ppay/web
```

Fifteen contract tests cover encrypted allocation isolation, funding failure, authorization, proof replay, partial transfers, expiry recovery, private collection totals, individual refunds, deadline enforcement and the unresolved-proof window. Four link cryptography tests check credential round-trips, wrong unlock codes, invalid payment IDs and tampered ciphertext. Four operator approval tests cover slow encryption, expired or revoked permissions and wallet changes. Twenty-five browser tests cover amount and CSV input, protected credential isolation, wallet selection, claim and payment validation, responsive layouts, withdrawal disclosure, public status without unauthorized decryption controls, settlement-feed rendering and provider-outage handling, collection validation, public collection status, documentation search, chapter navigation, internal anchors and responsive documentation layouts. The local FHE tests and browser fixtures are separate from the real testnet evidence above.

[GitHub CI](https://github.com/Mrgtee/ppay/actions) runs the contract, cryptography, operator approval, TypeScript, build and browser checks. See [network integration](docs/integration.md) for testnet configuration and preflight details.

### Project structure

| Directory            | What it contains                                                          |
| -------------------- | ------------------------------------------------------------------------- |
| `apps/web`           | Next.js/TypeScript app, wallet integration, Zama SDK and link encryption. |
| `packages/contracts` | Solidity payment and collection escrows, FHE probe and Hardhat tests.     |
| `packages/config`    | Public deployment and verification manifests.                             |
| `scripts`            | Reproducible network and browser test scripts.                            |
| `docs`               | Contract design, integration and verification details.                    |

The contract and its events are the source of truth; no application database stores recipients, balances or private claim keys.

### Approval expiry regression

A live rehearsal found that a temporary token operator permission could expire while encryption was running. The application now encrypts first and requests a fresh 15-minute approval using BNB chain time. Both Send and Collect were tested with an intentionally short-lived onchain approval; the old permission had expired, the new approval succeeded, and the actual transfer confirmed. See the [testnet transaction evidence](packages/config/operator-approval-testnet.json) and [regression tests](tests/operator-approval.test.mjs).

## Path to mainnet

Ppay is a working testnet application, not an audited production financial service. The escrow has an immutable token, bounded payment amounts and batch sizes, destination-bound claims, proof-gated settlement and no arbitrary owner withdrawal. Its deployed source has been verified independently.

Before accepting real funds:

1. Confirm supported Zama mainnet configuration and select a verified, redeemable confidential stablecoin. Replace the mock token addresses and disable the test mint flow. Repeat the tested shielding and withdrawal flow with the production asset, including interruptions, third-party finalization, exact ordinary-token redemption and the existing public-amount warning.
2. Audit both escrows, token behavior, access grants and browser credential handling independently. Add invariant and adversarial tests, including timeout/replay and interrupted proof recovery. Establish a funded-user recovery and incident response policy; the escrow cannot be upgraded in place.
3. Execute full ten-recipient batches and measure funding, claiming and proof latency with production limits. Test more wallet types and interruptions. Provide reliable RPC/relayer monitoring, safer retry guidance and a clearly disclosed gas model.
4. Complete security and legal/compliance review for the target payout market. Deploy and verify the mainnet contract only after the previous gates pass.

Current limitations: the mock asset has no monetary value; both payer and recipient need testnet gas; WalletConnect and the Zama relayer must be available; activity discovery is paged; the beneficiary’s private target cannot be independently checked by contributors before settlement; a lost private link cannot be reconstructed by Ppay, though its original payer can recover an unclaimed allocation after expiry. The app does not promise anonymous payments or protection against someone sharing a decrypted amount.
