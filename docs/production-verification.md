# Production verification

**31 December 2026, BSC testnet**

Current public URL: [www.ppay.fun](https://www.ppay.fun) · [Walkthrough](https://youtu.be/5LOUTOlXbMY) · [X profile](https://x.com/ppaybnb).

The earlier rehearsals ran at the original Vercel address, ppay-blond.vercel.app; their recorded origins are unchanged.

Revision used for the original two public payment rehearsals: `3de4901c3447f4f5282a0a4629086596808b703c`. Vercel completed the production build on Node 24. All six public routes returned 200 without login and all seven browser tests passed at mobile, tablet and desktop widths. [GitHub Checks](https://github.com/Mrgtee/ppay/actions/runs/52885430996) also passed for this revision.

The later UI refinements preserve the same escrow and test asset. The [README](../README.md) links the current application and its complete reproduction instructions.

## Independent end-to-end tests

The test used two distinct dedicated BSC testnet accounts, acting through separate browser contexts. The test adapter signed real testnet transactions; no private keys were provided to the hosted app. Both payments used 0.23 mock cUSDC. No mainnet funds were involved.

| Step | Standard payment | Protected payment |
| --- | --- | --- |
| Sender funds and verifies | Passed | Passed |
| Sender shares private claim credential | Passed | Passed |
| Recipient reveal and claim | Passed | Passed, incorrect unlock code rejected |
| Sender Activity amount | Passed | Passed |
| Recipient Activity amount | Passed | Passed |
| Recipient signed receipt | Passed | Passed |
| Reopening the standard completed link | Shows Claimed, no second claim button | — |
| Contract state independently read on BSC | Funded batch, Claimed payment, correct receiver | Funded batch, Claimed payment, correct receiver |

The protected workflow also minted and shielded mock USDC in the live wallet page and decrypted its private note. The seven production browser checks additionally checked protected link credential isolation. Both live test reports record no detected credential disclosure in their observed network requests; this is a test result, not a guarantee of anonymity or security in every circumstance.

## Public evidence

- [Standard report — five successful transactions](../packages/config/browser-production-standard-testnet.json) · [settlement](https://testnet.bscscan.com/tx/0x68bb26ef93294d19ca3caa45cd5d578d86cd8e1bea4808e91f86c5852cfb4634)
- [Protected report — seven successful transactions](../packages/config/browser-production-protected-testnet.json) · [settlement](https://testnet.bscscan.com/tx/0x01b222debd3a862d8e33eec678df119bae6a0ee9b320e28bb6306a80abf3b64e)
- [Sourcify exact creation/runtime match](https://repo.sourcify.dev/97/0x8E2eBBD406127B76FfE61bb2624a2d536a5697FE)

Anyone can look up the public payment IDs without connecting a wallet in [Activity](https://www.ppay.fun/activity):

- Standard: `0x854e27d92ff9915b5cc742a99cedcab48c4adbe13a2eb65caddf32ea7bf30ac4`
- Protected: `0xc4bd86f8853dfb0e0709f2ed49f7292b7aceeb48ddf6c5744fee8662cc07861b`

Amounts stay hidden from visitors who do not have decryption permission. These settled IDs are public evidence, not spendable links. The private link keys and unlock codes are not included.

## Walkthrough evidence

The final video records a two-recipient batch with protected links and real testnet transfers. The [walkthrough manifest](../packages/config/browser-video-testnet.json) lists ten successful receipts and both public payment IDs. Inspect [the filmed first payment](https://www.ppay.fun/activity?payment=0x7d43b668aab22b1d09d44ffedbccc8403935f3e4e1341eb6e8af3cda27205c9f) without connecting a wallet. The prior withdrawal shown in the video was rechecked without sending another transaction.

## Additional wallet verification

- [RainbowKit wallet picker and real BSC sender/recipient rehearsal](../packages/config/browser-wallet-picker-testnet.json)
- [Independent WalletConnect pairing and authorized decryption](../packages/config/walletconnect-testnet.json)
- [Custom-domain WalletConnect pairing and authorized decryption](../packages/config/walletconnect-custom-domain-testnet.json). The 14 browser checks also passed against www.ppay.fun with the live public proof enabled.
- [Earlier local-origin standard](../packages/config/browser-testnet.json) and [protected](../packages/config/browser-protected-testnet.json) payment reports

The wallet relay check verifies pairing and decryption, not every wallet's network support. The recorded browser tests are independent of contract unit tests.

## Recipient withdrawal

A separate local-origin browser rehearsal used a dedicated receiving wallet to withdraw 0.05 mock cUSDC. The UI required acknowledgement that conversion would reveal the amount. The finalization prompt was interrupted, the pending request hash survived a reload, and the app recognized completion when the same request was resumed.

The initial test harness expected both transactions to be submitted by the recipient, but another account finalized the request. Independent chain reads matched the request ID in both events and verified the ordinary mock USDC balance increased by exactly 50,000 base units (0.05). The harness now checks the matching finalization event regardless of the submitting account. Its read-only replay mode also passed against the recorded request, displayed the correct finalization link and submitted no new transaction. The final local browser regression suite passed all 14 checks with the real public payment lookup enabled.

- [Request](https://testnet.bscscan.com/tx/0x5ab5d9ab62e463c8bcd3013efb09fa278ce3fb822d0591baa20b2c91aea419b1)
- [Finalization](https://testnet.bscscan.com/tx/0xf9ade0636854720ac16b40d3eb907c569db3309669e92ff0e67e3724b07ffb9f)
- [Withdrawal report](../packages/config/browser-withdrawal-testnet.json)

## 1 January UI and settlement feed update

The redesigned landing and send pages display successful public transfer-verification events from the escrow. On the local production build the reader retrieved chain head 151866308 and independently confirmed the two filmed settlement receipts. The response contained payment IDs, transaction hashes and block numbers; no confidential amounts, link credentials or wallet addresses. Earlier verified receipts are identified as such when the recent event window has no completed transfers. If neither source can be verified, an unavailable or empty state appears instead of invented data.

The production build, eight contract tests, four link-security tests and sixteen browser tests passed locally, including the real public payment lookup, responsive layouts, wallet selection, scroll reveals and settlement-feed fallback. No testnet payment was sent during this read-only redesign verification.

## Reproduce checks

Use the app with a connected compatible testnet wallet, or run the read-only browser checks locally with:

```bash
PPAY_TEST_ORIGIN=https://www.ppay.fun npm run test:browser -w @ppay/web
```

The live transaction harness is a dedicated testnet tool requiring a locally generated separate sender and recipient fixture, mock token balance, and testnet gas. It refuses unexpected contracts or nonzero native transfers and refuses to overwrite existing evidence. The browser wallet fixture and private credentials must never be committed. Use the application wallet page to exercise an actual browser-extension wallet manually.

The verified scope is the current testnet application, not audited mainnet custody. External RPC and relayer availability may affect confirmation time.
