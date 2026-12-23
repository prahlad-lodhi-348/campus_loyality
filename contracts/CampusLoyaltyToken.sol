// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title CampusLoyaltyToken
 * @notice Educational shared-ledger ERC-20 prototype with a fixed 1,000 CLT supply.
 * @dev Strictly standard OpenZeppelin ERC20: no minting, burning, fees, or admin controls.
 */
contract CampusLoyaltyToken is ERC20 {
    uint256 public constant INITIAL_SUPPLY = 1_000 * 10 ** 18;

    constructor() ERC20("Campus Loyalty Token", "CLT") {
        _mint(msg.sender, INITIAL_SUPPLY);
    }
}
