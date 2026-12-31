# Network and asset

- BNB Smart Chain testnet, chain ID 97.
- Target asset: cUSDCMock, `0xbD875FBC6048461f703691793049Da082CeF9e78`.
- Target ordinary token: mock USDC, `0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc`.

These are the test assets from the hackathon brief. The integration must verify the deployed code, token ABI and encrypted transfer behavior before using the asset. The testnet is the only network configured for this build.

References: [hackathon and track](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon), [Zama documentation](https://docs.zama.org/protocol), [ERC-7984 confidential contracts](https://docs.openzeppelin.com/confidential-contracts/token).

## Release gates

1. Real network preflight: confirm the chain, token, FHE input and signed public result.
2. Escrow tests: valid funding, insufficient balance, independent claims, expiry recovery, replay protection and restricted decryption.
3. Real testnet transactions and wallet-to-wallet verification.
4. Web flow and mobile accessibility; verify that claim secrets never leave the browser.
5. Publish the deployment manifest, run instructions, test evidence and known limitations.

At this stage, only the repository structure is ready. No deployed Ppay contract or successful payment is claimed.
