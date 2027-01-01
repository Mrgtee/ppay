// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

import {FHE, euint64, ebool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IConfidentialToken} from "./PpayEscrow.sol";

/// @notice Fixed-deadline confidential pooled funding with individual refunds.
/// @dev Only credits the amount returned by the pinned ERC-7984 token.
contract PpayCollect is ZamaBscConfig, ReentrancyGuard {
    uint64 public constant MAX_INPUT = 1_000_000 * 1e6;
    uint64 public constant MAX_DURATION = 30 days;
    uint64 public constant PROOF_WINDOW = 7 days;

    enum Status { None, Open, Checking, Succeeded, Failed, Paying, PayoutIncomplete, Paid }
    enum RefundStatus { None, Pending, Incomplete, Refunded }

    struct Collection {
        address beneficiary;
        uint64 deadline;
        Status status;
        euint64 target;
        euint64 total;
        euint64 remaining;
        ebool check;
        uint32 attempt;
    }

    struct Contribution {
        bool exists;
        euint64 amount;
        euint64 remaining;
        ebool check;
        RefundStatus status;
        uint32 attempt;
    }

    IConfidentialToken public immutable token;
    mapping(bytes32 => Collection) private collections;
    mapping(bytes32 => mapping(address => Contribution)) private contributions;

    event CollectionCreated(bytes32 indexed id, address indexed beneficiary, uint64 deadline);
    event Contributed(bytes32 indexed id, address indexed contributor);
    event CollectionChecking(bytes32 indexed id);
    event CollectionResolved(bytes32 indexed id, bool successful, bool timedOut);
    event PayoutStarted(bytes32 indexed id, uint32 attempt);
    event PayoutVerified(bytes32 indexed id, uint32 attempt, bool complete);
    event RefundStarted(bytes32 indexed id, address indexed contributor, uint32 attempt);
    event RefundVerified(bytes32 indexed id, address indexed contributor, uint32 attempt, bool complete);

    error InvalidState();
    error InvalidDeadline();
    error Unauthorized();
    error InvalidAttempt();

    constructor(address asset) {
        require(block.chainid == 97 || block.chainid == 31337, "Testnet only");
        require(asset.code.length != 0, "Token must be a contract");
        token = IConfidentialToken(asset);
    }

    function collectionIdFor(address beneficiary, bytes32 salt) public pure returns (bytes32) {
        return keccak256(abi.encode(beneficiary, salt));
    }

    function createCollection(bytes32 salt, uint64 deadline, externalEuint64 encryptedTarget, bytes calldata proof)
        external nonReentrant returns (bytes32 id)
    {
        if (deadline <= block.timestamp || deadline > block.timestamp + MAX_DURATION) revert InvalidDeadline();
        id = collectionIdFor(msg.sender, salt);
        Collection storage c = collections[id];
        if (c.status != Status.None) revert InvalidState();
        c.beneficiary = msg.sender;
        c.deadline = deadline;
        c.status = Status.Open;
        c.target = FHE.fromExternal(encryptedTarget, proof);
        c.total = FHE.asEuint64(0);
        FHE.allowThis(c.target);
        FHE.allow(c.target, msg.sender);
        FHE.allowThis(c.total);
        emit CollectionCreated(id, msg.sender, deadline);
    }

    function contribute(bytes32 id, externalEuint64 encryptedAmount, bytes calldata proof) external nonReentrant {
        Collection storage c = collections[id];
        if (c.status != Status.Open || block.timestamp >= c.deadline) revert InvalidState();
        euint64 amount = FHE.fromExternal(encryptedAmount, proof);
        euint64 capacity = FHE.sub(FHE.asEuint64(type(uint64).max), c.total);
        ebool valid = FHE.and(FHE.gt(amount, uint64(0)), FHE.le(amount, MAX_INPUT));
        valid = FHE.and(valid, FHE.le(amount, capacity));
        euint64 request = FHE.select(valid, amount, FHE.asEuint64(0));
        FHE.allowTransient(request, address(token));
        euint64 actual = token.confidentialTransferFrom(msg.sender, address(this), request);

        Contribution storage p = contributions[id][msg.sender];
        euint64 previous = p.exists ? p.amount : FHE.asEuint64(0);
        p.exists = true;
        p.amount = FHE.add(previous, actual);
        p.remaining = p.amount;
        c.total = FHE.add(c.total, actual);
        FHE.allowThis(c.total);
        FHE.allowThis(p.amount);
        FHE.allow(p.amount, msg.sender);
        emit Contributed(id, msg.sender);
    }

    /// @notice Snapshot exactly once after the funding deadline; no live threshold oracle.
    function close(bytes32 id) external nonReentrant {
        Collection storage c = collections[id];
        if (c.status != Status.Open || block.timestamp < c.deadline ||
            block.timestamp >= c.deadline + PROOF_WINDOW) revert InvalidState();
        c.status = Status.Checking;
        ebool validTarget = FHE.and(FHE.gt(c.target, uint64(0)), FHE.le(c.target, MAX_INPUT));
        c.check = FHE.and(validTarget, FHE.ge(c.total, c.target));
        FHE.makePubliclyDecryptable(c.check);
        emit CollectionChecking(id);
    }

    function finalize(bytes32 id, bool successful, bytes calldata proof) external nonReentrant {
        Collection storage c = collections[id];
        if (c.status != Status.Checking || block.timestamp >= c.deadline + PROOF_WINDOW) revert InvalidState();
        _verify(c.check, successful, proof);
        c.status = successful ? Status.Succeeded : Status.Failed;
        if (successful) {
            c.remaining = c.total;
            FHE.allow(c.total, c.beneficiary);
        }
        emit CollectionResolved(id, successful, false);
    }

    /// @notice If nobody can complete the proof in time, unlock individual refunds.
    function expireUnresolved(bytes32 id) external nonReentrant {
        Collection storage c = collections[id];
        if ((c.status != Status.Open && c.status != Status.Checking) ||
            block.timestamp < c.deadline + PROOF_WINDOW) revert InvalidState();
        c.status = Status.Failed;
        emit CollectionResolved(id, false, true);
    }

    function withdraw(bytes32 id) external nonReentrant {
        Collection storage c = collections[id];
        if (msg.sender != c.beneficiary) revert Unauthorized();
        if (c.status != Status.Succeeded && c.status != Status.PayoutIncomplete) revert InvalidState();
        c.status = Status.Paying;
        ++c.attempt;
        (c.remaining, c.check) = _transfer(c.beneficiary, c.remaining);
        FHE.allow(c.remaining, c.beneficiary);
        emit PayoutStarted(id, c.attempt);
    }

    function finalizePayout(bytes32 id, uint32 attempt, bool complete, bytes calldata proof) external nonReentrant {
        Collection storage c = collections[id];
        if (c.status != Status.Paying) revert InvalidState();
        if (c.attempt != attempt) revert InvalidAttempt();
        _verify(c.check, complete, proof);
        c.status = complete ? Status.Paid : Status.PayoutIncomplete;
        emit PayoutVerified(id, attempt, complete);
    }

    function refund(bytes32 id) external nonReentrant {
        Collection storage c = collections[id];
        Contribution storage p = contributions[id][msg.sender];
        if (c.status != Status.Failed || !p.exists ||
            (p.status != RefundStatus.None && p.status != RefundStatus.Incomplete)) revert InvalidState();
        p.status = RefundStatus.Pending;
        ++p.attempt;
        (p.remaining, p.check) = _transfer(msg.sender, p.remaining);
        FHE.allow(p.remaining, msg.sender);
        emit RefundStarted(id, msg.sender, p.attempt);
    }

    function finalizeRefund(bytes32 id, address contributor, uint32 attempt, bool complete, bytes calldata proof)
        external nonReentrant
    {
        Contribution storage p = contributions[id][contributor];
        if (collections[id].status != Status.Failed || p.status != RefundStatus.Pending) revert InvalidState();
        if (p.attempt != attempt) revert InvalidAttempt();
        _verify(p.check, complete, proof);
        p.status = complete ? RefundStatus.Refunded : RefundStatus.Incomplete;
        emit RefundVerified(id, contributor, attempt, complete);
    }

    function getCollection(bytes32 id) external view returns (
        address beneficiary, uint64 deadline, Status status, bytes32 target,
        bytes32 total, bytes32 remaining, bytes32 check, uint32 attempt
    ) {
        Collection storage c = collections[id];
        return (c.beneficiary, c.deadline, c.status, euint64.unwrap(c.target), euint64.unwrap(c.total),
            euint64.unwrap(c.remaining), ebool.unwrap(c.check), c.attempt);
    }

    function getContribution(bytes32 id, address contributor) external view returns (
        bool exists, bytes32 amount, bytes32 remaining, RefundStatus status, bytes32 check, uint32 attempt
    ) {
        Contribution storage p = contributions[id][contributor];
        return (p.exists, euint64.unwrap(p.amount), euint64.unwrap(p.remaining), p.status, ebool.unwrap(p.check), p.attempt);
    }

    function _transfer(address to, euint64 remaining) private returns (euint64 unpaid, ebool complete) {
        FHE.allowTransient(remaining, address(token));
        euint64 actual = token.confidentialTransfer(to, remaining);
        unpaid = FHE.sub(remaining, actual);
        FHE.allowThis(unpaid);
        complete = FHE.eq(unpaid, uint64(0));
        FHE.makePubliclyDecryptable(complete);
    }

    function _verify(ebool check, bool result, bytes calldata proof) private {
        if (!FHE.isInitialized(check)) revert InvalidState();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = ebool.unwrap(check);
        FHE.checkSignatures(handles, abi.encode(result), proof);
    }
}
