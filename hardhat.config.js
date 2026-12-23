require("dotenv/config");
require("@nomicfoundation/hardhat-ethers");
require("@nomicfoundation/hardhat-chai-matchers");

const rawPrivateKey = (process.env.SEPOLIA_PRIVATE_KEY || "").trim();
const isPlaceholderKey =
  !rawPrivateKey ||
  /^0x0+$/.test(rawPrivateKey) ||
  rawPrivateKey === "YOUR_PRIVATE_KEY";
const sepoliaAccounts = isPlaceholderKey
  ? []
  : [rawPrivateKey.startsWith("0x") ? rawPrivateKey : `0x${rawPrivateKey}`];

/** @type {import("hardhat/config").HardhatUserConfig} */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },
  networks: {
    hardhat: {
      chainId: 31337
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337
    },
    sepolia: {
      url: (process.env.SEPOLIA_RPC_URL || "").trim(),
      chainId: 11155111,
      accounts: sepoliaAccounts
    }
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts"
  }
};
