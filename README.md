# Ppay

Pay anyone. Privately.

Ppay is a payment-link application for small teams that pay contributors in stablecoins. A sender can fund one payment or several payments together, then share a separate link with each recipient. The recipient chooses their wallet when they claim.

The project targets the Zama Confidential Onchain Finance track of the BNB Chain Privacy Hackathon. We are building for BNB Smart Chain testnet, not mainnet.

The intended privacy boundary is payment amounts and confidential balances. Wallet addresses, transaction activity and timing can still be public. A payment link is a bearer credential, so it must be shared privately.

## Development

The repository is being built around a real Zama FHE integration. See [integration notes](docs/integration.md) for the current verified state. The planned escrow will only mark payments funded or claimed after checking the confidential transfer result.

No mainnet funds or real personal payment information are required.
