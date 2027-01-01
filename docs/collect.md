# Confidential collections

Collect is a many-to-one counterpart to Ppay's single and batch payment links. A group can coordinate a shared purchase, audit, grant or other funding goal without placing individual contribution amounts on a public ledger.

## Protocol and permissions

The fixed beneficiary creates a collection ID from their address and a random salt, submits an encrypted target and sets a deadline. The contract uses the same pinned testnet ERC-7984 mock token as the payment escrow. There is no admin withdrawal, changing a deadline or replacing a beneficiary.

Each contribution requests an encrypted transfer. A request outside the input range (positive, at most one million cUSDC), or above the remaining uint64 capacity, is changed to encrypted zero. The contract credits only the amount actually transferred. A contributor can use the wallet's decryption permit to check cumulative credit; other wallets do not have access. The target is revealed only to the creator. Encrypted target validity is also checked in the final decision, so an invalid target cannot produce success.

The total is never released during funding. At the fixed deadline anyone may call close, which creates one publicly decryptable encrypted boolean comparing the total with the valid target. Anyone may submit the signed KMS proof before the seven-day proof window closes. A success grants aggregate decryption to the beneficiary and enables payout. On failure, or after an unresolved proof window, every contributor may request a refund of their own actual credit. No external price or threshold oracle is used.

Payouts and refunds store encrypted unpaid remainders. Once a transfer starts, its destination is fixed. Another attempt requires verification of the previous completion proof, and only the remaining amount is sent. The latest attempt number and proof handle prevent replay. The contract does not iterate over contributors, so refunds are independent.

| State            | Allowed transition                                           |
| ---------------- | ------------------------------------------------------------ |
| Open             | Contributions before deadline; close after deadline          |
| Checking         | Finalize signed decision, or timeout after seven days        |
| Succeeded        | Beneficiary withdraws pool                                   |
| Paying           | Anyone verifies payout                                       |
| PayoutIncomplete | Beneficiary retries remaining balance                        |
| Paid             | Terminal                                                     |
| Failed           | Each contributing wallet requests/refinalizes its own refund |

## Privacy and limitations

- Individual credits, funding target and pool balance are encrypted. The beneficiary learns total only after success, not another wallet's credit.
- Wallets, transaction links, timing, deadline, binary decision and settlement status are public. With a single contributor or colluding participants, the successful aggregate and known contributions can reveal someone else's amount. Conversion to ordinary tokens exposes the converted amount.
- Contributions can move less than the requested amount or zero; a transaction receipt alone does not prove that the requested amount was credited.
- Participants cannot independently verify the organiser's privately stated target before contributing. This is an explicit tradeoff: the contract enforces the committed encrypted target, but the parties must trust the organiser's description of that target. Selective target disclosure and a separately verifiable public-target mode are possible future enhancements.
- A timeout triggers refunds if the outcome has not been finalized, even if a success proof could later be produced. The seven-day timeout does not bypass token or KMS requirements for refund completion. Once a payout has started, it must be verified rather than refunded.
- The escrow is testnet-only and assumes the pinned ERC-7984 token credits actual returned amounts and grants the caller access to its returned handle. Audit both the token and collection contract before accepting any real funds.

## Reproduce

Run `npm run compile` and `npm test` for the Hardhat mock FHE checks. The deployed artifact and bytecode match are in `packages/config/collect-bsc-testnet.json` and `packages/config/collect-source-verification.json`. Use the web Collect page or the testnet-only `scripts/rehearse-collect-testnet.mjs` with dedicated test accounts, enough tBNB and the mock asset. It creates two collections, verifies isolated contributor decryption, waits for the fixed deadline, performs one payout and refunds two contributors in the unsuccessful pool. Never pass mainnet keys or funds to these scripts.

The separate `scripts/browser-collect-testnet.mjs` exercises the local production build through independent browser wallets. It creates another collection, contributes from both wallets, reveals only authorized values, waits for the deadline, verifies payout in the UI, checks both refunded views and finds the collection in onchain history. The script restricts signing to the collection contract and its mock token operator. See `packages/config/browser-collect-testnet.json` for the confirmed testnet transactions.
