// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

import {FHE, euint64, ebool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @notice Integration harness for encrypted input, comparison, and KMS verification.
/// @dev No token custody. Not part of the payment escrow.
contract FheProbe is ZamaBscConfig {
    struct Check {
        euint64 amount;
        ebool nonzero;
        bool finalized;
        bool result;
    }

    mapping(address => Check) private checks;

    function submit(externalEuint64 input, bytes calldata proof, address viewer) external {
        require(viewer != address(0), "Invalid viewer");
        euint64 amount = FHE.fromExternal(input, proof);
        ebool nonzero = FHE.gt(amount, uint64(0));
        FHE.allowThis(amount);
        FHE.allow(amount, msg.sender);
        FHE.allow(amount, viewer);
        FHE.makePubliclyDecryptable(nonzero);
        checks[msg.sender] = Check(amount, nonzero, false, false);
    }

    function read(address payer) external view returns (bytes32 amount, bytes32 check, bool finalized, bool result) {
        Check storage c = checks[payer];
        return (euint64.unwrap(c.amount), ebool.unwrap(c.nonzero), c.finalized, c.result);
    }

    function finalize(address payer, bool result, bytes calldata proof) external {
        Check storage c = checks[payer];
        require(FHE.isInitialized(c.nonzero) && !c.finalized, "No pending check");
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = ebool.unwrap(c.nonzero);
        FHE.checkSignatures(handles, abi.encode(result), proof);
        c.finalized = true;
        c.result = result;
    }
}
