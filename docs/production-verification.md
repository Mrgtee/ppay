# Production verification

**31 December 2026, BSC testnet**

Public URL: [ppay-blond.vercel.app](https://ppay-blond.vercel.app)

Deployed Git revision: `3de4901c3447f4f5282a0a4629086596808b703c`. Vercel completed the production build on Node 24. All six public routes returned 200 without login and all seven browser tests passed at mobile, tablet and desktop widths. [GitHub Checks](https://github.com/Mrgtee/ppay/actions/runs/52885430996) also passed for this revision.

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

Anyone can look up the public payment IDs without connecting a wallet in [Activity](https://ppay-blond.vercel.app/activity):

- Standard: `0x854e27d92ff9915b5cc742a99cedcab48c4adbe13a2eb65caddf32ea7bf30ac4`
- Protected: `0xc4bd86f8853dfb0e0709f2ed49f7292b7aceeb48ddf6c5744fee8662cc07861b`

Amounts stay hidden from visitors who do not have decryption permission. These settled IDs are public evidence, not spendable links. The private link keys and unlock codes are not included.

## Reproduce checks

Use the app with a connected compatible testnet wallet, or run the read-only browser checks locally with:

```bash
PPAY_TEST_ORIGIN=https://ppay-blond.vercel.app npm run test:browser -w @ppay/web
```

The live transaction harness is a dedicated testnet tool requiring a locally generated separate sender and recipient fixture, mock token balance, and testnet gas. It refuses unexpected contracts or nonzero native transfers and refuses to overwrite existing evidence. The browser wallet fixture and private credentials must never be committed. Use the application wallet page to exercise an actual browser-extension wallet manually.

The verified scope is the current testnet application, not audited mainnet custody. External RPC and relayer availability may affect confirmation time.
