# Network and asset

- BNB Smart Chain testnet, chain ID 97.
- Confidential asset: cUSDCMock, `0xbD875FBC6048461f703691793049Da082CeF9e78`.
- Underlying ordinary token: mock USDC, `0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc`.

These are the test assets from the hackathon brief. The deployed code, token ABI and encrypted transfer behavior were verified before deploying the payment escrow. The testnet is the only network configured for this build.

References: [hackathon and track](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon), [Zama documentation](https://docs.zama.org/protocol), [ERC-7984 confidential contracts](https://docs.openzeppelin.com/confidential-contracts/token).

## Completed testnet release gates

1. Real network preflight: confirm the chain, token, FHE input and signed public result.
2. Escrow tests: valid funding, insufficient balance, independent claims, expiry recovery, replay protection and restricted decryption.
3. Real testnet transactions and wallet-to-wallet verification.
4. Web flow and mobile accessibility; verify that claim secrets never leave the browser.
5. Publish the deployment manifest, run instructions, test evidence and known limitations.

All five gates have been exercised on testnet. The escrow is deployed, source-verified and publicly usable. See the [escrow rehearsal](escrow.md), [browser verification](production-verification.md) and [README](../README.md#testnet-evidence). These checks do not establish mainnet readiness.

## Preflight result

Read-only checks on 31 December 2026 confirmed chain ID 97 and code at the wrapper, underlying token, ACL, KMS verifier, input verifier and coprocessor addresses. Both tokens use six decimals. The wrapper's underlying address matches USDCMock and its confidential balance and operator calls respond.

The local FHE probe compiles with Solidity 0.8.28 (Cancun), using the pinned Zama Solidity configuration, and verified the authorized and rejected user decryption paths and the exact public boolean proof. This uses the local FHE test backend, not evidence of a live transaction.

Run `npm ci`, `npm run preflight`, `npm run compile` and `npm test`. With a funded dedicated testnet wallet, run `node --env-file=/path/to/testnet.env scripts/probe-testnet.mjs` from the repository root. Never use a mainnet key.

## Real FHE probe on BSC testnet

The isolated no-custody probe was deployed and tested on 31 December. The official SDK encrypted a synthetic amount, an independent ephemeral link authority decrypted its own value, and an unrelated wallet received `NotEntitledError`. The public boolean proof was finalized by the real onchain KMS verifier.

- Probe: [0x7B2Ab357911827E6711f180F0794560ddbb103e3](https://testnet.bscscan.com/address/0x7B2Ab357911827E6711f180F0794560ddbb103e3)
- [Deploy](https://testnet.bscscan.com/tx/0xa8be663f20a3b9355b3fc17eb915b704af1429cca4fbc7ede24fb66749388e14)
- [Encrypted input](https://testnet.bscscan.com/tx/0xf77cf5bfc9666545d126cf4fc07f29692100696a90ca54cfbf47af05b2c34579)
- [Proof finalization](https://testnet.bscscan.com/tx/0x709d4ec4372ae6e762e0eaf7e3529ec04224d3d34907ceb6627f22ddcdd14dd9)

This verifies the integration primitives. The [separate escrow deployment and confidential payment rehearsal](escrow.md#live-escrow-rehearsal) verify actual transfers using the confidential token.
