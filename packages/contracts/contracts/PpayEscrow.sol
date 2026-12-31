// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

import {FHE, euint64, euint128, ebool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IConfidentialToken {
    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64);
    function confidentialTransfer(address to, euint64 amount) external returns (euint64);
}

/// @notice One funded batch, independent bearer claim authorities, and payer expiry recovery.
/// @dev Assumes an ERC-7984 token that returns the actual amount moved and grants this caller
///      access to that encrypted result. Deployment pins the verified testnet token.
contract PpayEscrow is ZamaBscConfig, EIP712, ReentrancyGuard {
    uint256 public constant MAX_BATCH = 10;
    uint64 public constant MAX_PAYMENT = 1_000_000 * 1e6;
    uint64 public constant MAX_LIFETIME = 30 days;
    bytes32 public constant CLAIM_TYPEHASH = keccak256(
        "Claim(bytes32 paymentId,address recipient,uint256 nonce,uint64 deadline)"
    );

    enum BatchStatus { None, Pending, Funded, Failed, Refunding, RefundIncomplete, Refunded }
    enum PaymentStatus { None, Active, Claiming, ClaimIncomplete, Claimed, Recovering, RecoveryIncomplete, Recovered }

    struct Batch {
        address payer;
        uint64 expiry;
        uint16 count;
        BatchStatus status;
        euint64 actual;
        euint64 failedRemaining;
        ebool check;
        uint32 attempt;
    }

    struct Payment {
        bytes32 batchId;
        address authority;
        address destination;
        PaymentStatus status;
        euint64 amount;
        euint64 remaining;
        euint64 received;
        ebool check;
        uint32 attempt;
    }

    IConfidentialToken public immutable token;
    mapping(bytes32 => Batch) private batches;
    mapping(bytes32 => Payment) private payments;

    event BatchCreated(bytes32 indexed batchId, address indexed payer, uint64 expiry, uint16 count);
    event PaymentCreated(bytes32 indexed paymentId, bytes32 indexed batchId, address indexed authority);
    event BatchFundingVerified(bytes32 indexed batchId, bool funded);
    event PaymentTransferStarted(bytes32 indexed paymentId, address indexed destination, uint32 attempt, bool recovery);
    event PaymentTransferVerified(bytes32 indexed paymentId, uint32 attempt, bool complete);
    event FailedRefundStarted(bytes32 indexed batchId, uint32 attempt);
    event FailedRefundVerified(bytes32 indexed batchId, uint32 attempt, bool complete);

    error InvalidBatch();
    error InvalidAuthority();
    error InvalidExpiry();
    error InvalidState();
    error InvalidRecipient();
    error Unauthorized();
    error InvalidClaimSignature();
    error Expired();
    error NotExpired();
    error InvalidAttempt();

    constructor(address asset) EIP712("Ppay", "1") {
        require(block.chainid == 97 || block.chainid == 31337, "Testnet only");
        require(asset.code.length != 0, "Token must be a contract");
        token = IConfidentialToken(asset);
    }

    function batchIdFor(address payer, bytes32 salt) public pure returns (bytes32) {
        return keccak256(abi.encode(payer, salt));
    }

    function paymentIdFor(bytes32 batchId, uint256 index) public pure returns (bytes32) {
        return keccak256(abi.encode(batchId, index));
    }

    function createBatch(bytes32 salt, address[] calldata authorities, uint64 expiry,
        externalEuint64[] calldata encryptedAmounts, bytes calldata proof)
        external nonReentrant returns (bytes32 batchId)
    {
        uint256 count = authorities.length;
        if (count == 0 || count > MAX_BATCH || count != encryptedAmounts.length) revert InvalidBatch();
        if (expiry <= block.timestamp || expiry > block.timestamp + MAX_LIFETIME) revert InvalidExpiry();
        batchId = batchIdFor(msg.sender, salt);
        Batch storage b = batches[batchId];
        if (b.status != BatchStatus.None) revert InvalidBatch();

        b.payer = msg.sender;
        b.expiry = expiry;
        b.count = uint16(count);
        b.status = BatchStatus.Pending;
        euint128 total = FHE.asEuint128(0);
        ebool valid = FHE.asEbool(true);
        for (uint256 i; i < count; ++i) {
            address authority = authorities[i];
            if (authority == address(0) || authority == address(this) || authority == address(token)) revert InvalidAuthority();
            for (uint256 j; j < i; ++j) {
                if (authorities[j] == authority) revert InvalidAuthority();
            }
            euint64 amount = FHE.fromExternal(encryptedAmounts[i], proof);
            valid = FHE.and(valid, FHE.and(FHE.gt(amount, uint64(0)), FHE.le(amount, MAX_PAYMENT)));
            total = FHE.add(total, FHE.asEuint128(amount));
            bytes32 paymentId = paymentIdFor(batchId, i);
            Payment storage p = payments[paymentId];
            p.batchId = batchId;
            p.authority = authority;
            p.status = PaymentStatus.Active;
            p.amount = amount;
            p.remaining = amount;
            FHE.allowThis(amount);
            FHE.allow(amount, msg.sender);
            FHE.allow(amount, authority);
            emit PaymentCreated(paymentId, batchId, authority);
        }
        // Validate the wide sum before narrowing; an invalid batch requests encrypted zero.
        valid = FHE.and(valid, FHE.le(total, uint128(type(uint64).max)));
        euint64 requested = FHE.select(valid, FHE.asEuint64(total), FHE.asEuint64(0));
        FHE.allowTransient(requested, address(token));
        euint64 actual = token.confidentialTransferFrom(msg.sender, address(this), requested);
        b.actual = actual;
        b.failedRemaining = actual;
        FHE.allowThis(actual);
        FHE.allow(actual, msg.sender);
        b.check = FHE.and(valid, FHE.eq(actual, requested));
        FHE.makePubliclyDecryptable(b.check);
        emit BatchCreated(batchId, msg.sender, expiry, uint16(count));
    }

    function finalizeFunding(bytes32 batchId, bool funded, bytes calldata proof) external nonReentrant {
        Batch storage b = batches[batchId];
        if (b.status != BatchStatus.Pending) revert InvalidState();
        _verify(b.check, funded, proof);
        b.status = funded ? BatchStatus.Funded : BatchStatus.Failed;
        emit BatchFundingVerified(batchId, funded);
    }

    function claim(bytes32 paymentId, address recipient, uint64 deadline, bytes calldata authorization)
        external nonReentrant
    {
        Payment storage p = payments[paymentId];
        Batch storage b = batches[p.batchId];
        if (p.status != PaymentStatus.Active || b.status != BatchStatus.Funded) revert InvalidState();
        if (block.timestamp >= b.expiry || block.timestamp > deadline || deadline > b.expiry) revert Expired();
        _validateRecipient(recipient);
        if (recipient != msg.sender) revert Unauthorized();
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(CLAIM_TYPEHASH, paymentId, recipient, uint256(0), deadline)));
        if (ECDSA.recover(digest, authorization) != p.authority) revert InvalidClaimSignature();
        p.destination = recipient;
        _transfer(paymentId, p, b, false);
    }

    function recover(bytes32 paymentId) external nonReentrant {
        Payment storage p = payments[paymentId];
        Batch storage b = batches[p.batchId];
        if (p.status != PaymentStatus.Active || b.status != BatchStatus.Funded) revert InvalidState();
        if (msg.sender != b.payer) revert Unauthorized();
        if (block.timestamp < b.expiry) revert NotExpired();
        p.destination = b.payer;
        _transfer(paymentId, p, b, true);
    }

    /// @notice Retry only the unpaid remainder, to the destination locked by the original action.
    function retryPayment(bytes32 paymentId) external nonReentrant {
        Payment storage p = payments[paymentId];
        Batch storage b = batches[p.batchId];
        bool recovering = p.status == PaymentStatus.RecoveryIncomplete;
        if (!recovering && p.status != PaymentStatus.ClaimIncomplete) revert InvalidState();
        if (msg.sender != p.destination) revert Unauthorized();
        _transfer(paymentId, p, b, recovering);
    }

    function _transfer(bytes32 paymentId, Payment storage p, Batch storage b, bool recovery) private {
        p.status = recovery ? PaymentStatus.Recovering : PaymentStatus.Claiming;
        ++p.attempt;
        euint64 beforeTransfer = p.remaining;
        FHE.allowTransient(beforeTransfer, address(token));
        euint64 actual = token.confidentialTransfer(p.destination, beforeTransfer);
        p.remaining = FHE.sub(beforeTransfer, actual);
        p.received = FHE.sub(p.amount, p.remaining);
        FHE.allowThis(p.remaining);
        FHE.allowThis(p.received);
        FHE.allow(p.remaining, b.payer);
        FHE.allow(p.received, b.payer);
        FHE.allow(p.received, p.destination);
        p.check = FHE.eq(p.remaining, uint64(0));
        FHE.makePubliclyDecryptable(p.check);
        emit PaymentTransferStarted(paymentId, p.destination, p.attempt, recovery);
    }

    function finalizePayment(bytes32 paymentId, uint32 attempt, bool complete, bytes calldata proof) external nonReentrant {
        Payment storage p = payments[paymentId];
        bool recovering = p.status == PaymentStatus.Recovering;
        if (!recovering && p.status != PaymentStatus.Claiming) revert InvalidState();
        if (attempt != p.attempt) revert InvalidAttempt();
        _verify(p.check, complete, proof);
        p.status = recovering
            ? (complete ? PaymentStatus.Recovered : PaymentStatus.RecoveryIncomplete)
            : (complete ? PaymentStatus.Claimed : PaymentStatus.ClaimIncomplete);
        emit PaymentTransferVerified(paymentId, attempt, complete);
    }

    /// @notice Failed funding never enables claims. Return only the amount actually received.
    function refundFailedBatch(bytes32 batchId) external nonReentrant {
        Batch storage b = batches[batchId];
        if (b.status != BatchStatus.Failed && b.status != BatchStatus.RefundIncomplete) revert InvalidState();
        if (msg.sender != b.payer) revert Unauthorized();
        b.status = BatchStatus.Refunding;
        ++b.attempt;
        euint64 remaining = b.failedRemaining;
        FHE.allowTransient(remaining, address(token));
        euint64 actual = token.confidentialTransfer(b.payer, remaining);
        b.failedRemaining = FHE.sub(remaining, actual);
        FHE.allowThis(b.failedRemaining);
        FHE.allow(b.failedRemaining, b.payer);
        b.check = FHE.eq(b.failedRemaining, uint64(0));
        FHE.makePubliclyDecryptable(b.check);
        emit FailedRefundStarted(batchId, b.attempt);
    }

    function finalizeFailedRefund(bytes32 batchId, uint32 attempt, bool complete, bytes calldata proof) external nonReentrant {
        Batch storage b = batches[batchId];
        if (b.status != BatchStatus.Refunding) revert InvalidState();
        if (attempt != b.attempt) revert InvalidAttempt();
        _verify(b.check, complete, proof);
        b.status = complete ? BatchStatus.Refunded : BatchStatus.RefundIncomplete;
        emit FailedRefundVerified(batchId, attempt, complete);
    }

    function getBatch(bytes32 batchId) external view returns (address payer, uint64 expiry, uint16 count,
        BatchStatus status, bytes32 actual, bytes32 check, uint32 attempt, bytes32 failedRemaining)
    {
        Batch storage b = batches[batchId];
        return (b.payer, b.expiry, b.count, b.status, euint64.unwrap(b.actual), ebool.unwrap(b.check), b.attempt,
            euint64.unwrap(b.failedRemaining));
    }

    function getPayment(bytes32 paymentId) external view returns (bytes32 batchId, address authority,
        address destination, PaymentStatus status, bytes32 amount, bytes32 remaining, bytes32 received,
        bytes32 check, uint32 attempt)
    {
        Payment storage p = payments[paymentId];
        return (p.batchId, p.authority, p.destination, p.status, euint64.unwrap(p.amount), euint64.unwrap(p.remaining),
            euint64.unwrap(p.received), ebool.unwrap(p.check), p.attempt);
    }

    function _verify(ebool check, bool result, bytes calldata proof) private {
        if (!FHE.isInitialized(check)) revert InvalidState();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = ebool.unwrap(check);
        FHE.checkSignatures(handles, abi.encode(result), proof);
    }

    function _validateRecipient(address recipient) private view {
        if (recipient == address(0) || recipient == address(this) || recipient == address(token)) revert InvalidRecipient();
    }
}
