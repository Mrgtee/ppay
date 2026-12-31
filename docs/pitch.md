# Ppay walkthrough

Target: under three minutes. Record the real testnet app and actual transaction evidence after the public deployment has been checked. Use synthetic contributor amounts only. Do not show a raw claim link, private key or unlock code in the recording.

## Opening (0:00–0:25)

When a small team pays freelancers or contributors in stablecoins, they usually have to collect wallet addresses. If those transfers go through a normal public blockchain, anyone can see how much each person was paid. Ppay changes that. The sender funds a payment link and the recipient chooses a compatible wallet when they claim.

## Send and claim (0:25–1:10)

I can enter one amount, choose how long the link should remain available and fund it. Ppay waits for a verified funding result before it lets me share the link. The recipient opens the link, reveals their own amount, connects a wallet and claims. If I choose a protected link, I share an unlock code separately.

Show the actual browser flow. Do not present an unverified pending transaction as complete.

## Multiple payments (1:10–1:50)

For a team payout, I prepare several amounts together. Zama allows the contract to calculate and check the total while those amounts are encrypted. Each link has a separate signing authority, so one recipient cannot decrypt another person's allocation. The contract has already settled a three-payment batch on BSC testnet: two independent claims and one expiry recovery.

Show the verified evidence and the onchain state. Explain a public success bit is intentionally visible.

## Privacy and recovery (1:50–2:30)

Ppay does not hide wallet addresses, transaction timing or the number of payments. It protects the amounts and confidential balances. If a confidential transfer returns zero or is incomplete, Ppay keeps the unresolved balance reserved instead of telling someone that a successful transaction receipt means they have been paid. An unclaimed link can be recovered after expiry.

Show the denied decryption and recovery evidence. Explain why the recipient needs testnet gas and what an account-signed receipt means.

## Close (2:30–2:55)

Ppay is a working BNB Smart Chain testnet application using Zama FHE. Its deployed escrow source has been independently matched by Sourcify, and the repository contains the transaction hashes, tests and run instructions. The aim is to make private contributor payouts practical without making people learn a new payment system.

Finish with the Ppay mark, deployed app URL and public GitHub repository. Testnet only; not yet independently audited.
