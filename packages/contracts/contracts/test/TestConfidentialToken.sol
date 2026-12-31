// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

import {FHE, euint64, ebool} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @dev Local tests only. Models encrypted ERC-7984 transfers, including zero and partial returns.
/// Never deploy as a payment asset.
contract TestConfidentialToken is ZamaBscConfig {
    mapping(address => euint64) private balances;
    mapping(address => mapping(address => uint48)) private operators;
    bool public limited;
    uint64 public limit;
    constructor() { require(block.chainid == 31337, "Local test only"); }

    function setOperator(address operator, uint48 until) external {
        operators[msg.sender][operator] = until;
    }

    function setLimit(bool enabled, uint64 amount) external {
        limited = enabled;
        limit = amount;
    }

    function mint(address account, uint64 amount) external {
        _save(account, FHE.add(_balance(account), FHE.asEuint64(amount)));
    }

    function confidentialBalanceOf(address account) external view returns (euint64) {
        return balances[account];
    }

    function confidentialTransferFrom(address from,address to,euint64 amount) external returns (euint64) {
        require(msg.sender == from || operators[from][msg.sender] >= block.timestamp, "Not operator");
        return _move(from, to, amount);
    }

    function confidentialTransfer(address to,euint64 amount) external returns (euint64) {
        return _move(msg.sender, to, amount);
    }

    function _balance(address account) private returns (euint64) {
        if (!FHE.isInitialized(balances[account])) _save(account, FHE.asEuint64(0));
        return balances[account];
    }

    function _save(address account, euint64 balance) private {
        balances[account] = balance;
        FHE.allowThis(balance);
        FHE.allow(balance, account);
    }

    function _move(address from,address to,euint64 amount) private returns (euint64 actual) {
        require(from != to && to != address(0), "Invalid destination");
        euint64 beforeBalance = _balance(from);
        euint64 requested = limited ? FHE.min(amount, FHE.asEuint64(limit)) : amount;
        actual = FHE.select(FHE.le(requested,beforeBalance), requested,FHE.asEuint64(0));
        _save(from,FHE.sub(beforeBalance,actual));
        _save(to,FHE.add(_balance(to),actual));
        FHE.allowTransient(actual,msg.sender);
    }
}
