# Payment escrow

Ppay uses one ERC-7984 token. A sender approves the escrow as an operator for a limited period, then submits encrypted amounts with a batch salt and a separate public claim-authority address for each payment. The contract derives IDs from the sender and salt, so another address cannot take over a pending batch by using the same salt.

The contract adds the amounts as encrypted 128-bit integers, checks that each is positive and within the limit, narrows only a valid total, and requests one confidential transfer. It compares the returned amount with the requested amount under FHE. A signed KMS proof of that comparison must confirm funding before a claim is possible. A transaction receipt alone is not proof that a confidential transfer moved funds.

Each payment is authorized by a fresh link key. Its EIP-712 signature binds the chain, escrow, payment ID, destination, nonce and deadline. The recipient's wallet must send the claim transaction. An observed signature cannot change the destination. Each link holder can decrypt its own allocation, but not other allocations or the batch funding total.

After a claim starts, a destination is locked. The escrow subtracts the token's actual transferred amount and only marks a payment settled when a signed proof verifies zero remaining. A partial or zero transfer does not lose the outstanding amount; the locked destination can retry only that remainder. A pending proof cannot be bypassed by a second transfer. Unclaimed payments can be recovered by the payer at expiry; a failed batch can refund only funds actually received.

## States

Batch: Pending → Funded or Failed. Failed → Refunding → Refunded or RefundIncomplete.

Payment: Active → Claiming → Claimed or ClaimIncomplete. At expiry the payer may instead Recover → Recovered or RecoveryIncomplete. Incomplete states may retry to the locked destination. The batch must be Funded for active payments to be redeemable. The application must display batch state alongside payment state.

## Tests and model boundary

The local test-only token models confidential transfers that can return zero or partial values. It is not a product token and rejects deployment outside the local network. Tests cover independent claims, decryption isolation, wrong signatures, stale attempts, forged boolean proofs, insufficient funding, partial refund and settlement retries, expiry and duplicate authorities/salts.

Real BSC execution and performance must still be verified against cUSDCMock. The escrow trusts that the immutable official ERC-7984 token returns the actual transferred amount and authorizes the result for the caller. The local test backend does not establish real-network confidentiality or gas bounds.
