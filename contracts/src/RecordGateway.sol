// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// ENSIP-10 extended resolver that answers every lookup offchain (EIP-3668, CCIP-Read). Dissent uses it so a juror's
/// track record, computed from the database and checkable against Hedera, resolves as an ENS text record without
/// anyone writing it onchain. The gateway signs each answer; this contract only accepts answers signed by `signer`.
contract RecordGateway {
    error OffchainLookup(address sender, string[] urls, bytes callData, bytes4 callbackFunction, bytes extraData);
    error NotOwner();
    error Expired();
    error BadSignature();

    event UrlChanged(string url);
    event SignerChanged(address signer);

    address public owner;
    address public signer;
    string public url;

    constructor(string memory _url, address _signer) {
        owner = msg.sender;
        url = _url;
        signer = _signer;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function setUrl(string calldata _url) external onlyOwner {
        url = _url;
        emit UrlChanged(_url);
    }

    function setSigner(address _signer) external onlyOwner {
        signer = _signer;
        emit SignerChanged(_signer);
    }

    /// ENSIP-10: called for the name itself and every subname under it.
    function resolve(bytes calldata name, bytes calldata data) external view returns (bytes memory) {
        bytes memory callData = abi.encodeWithSelector(this.resolve.selector, name, data);
        string[] memory urls = new string[](1);
        urls[0] = url;
        revert OffchainLookup(address(this), urls, callData, this.resolveCallback.selector, callData);
    }

    /// Verifies the gateway's signature over (this contract, expiry, the original request, the answer).
    function resolveCallback(bytes calldata response, bytes calldata extraData) external view returns (bytes memory) {
        (bytes memory result, uint64 expires, bytes memory sig) = abi.decode(response, (bytes, uint64, bytes));
        if (expires < block.timestamp) revert Expired();
        bytes32 digest = keccak256(abi.encodePacked(hex"1900", address(this), expires, keccak256(extraData), keccak256(result)));
        if (ECDSA.recover(digest, sig) != signer) revert BadSignature();
        return result;
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x9061b923 /* IExtendedResolver */ || id == 0x01ffc9a7 /* ERC-165 */;
    }
}
