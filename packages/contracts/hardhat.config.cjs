require('@fhevm/hardhat-plugin');
require('@nomicfoundation/hardhat-ethers');

const accounts = process.env.PPAY_DEPLOYER_PRIVATE_KEY
  ? [process.env.PPAY_DEPLOYER_PRIVATE_KEY] : [];
module.exports = {
  solidity: {
    version: '0.8.28',
    settings: {
      evmVersion: 'cancun',
      optimizer: { enabled: true, runs: 200 },
      viaIR: true,
    },
  },
  networks: {
    hardhat: { chainId: 31337 },
    bscTestnet: {
      chainId: 97,
      url: process.env.BSC_TESTNET_RPC || 'https://bsc-testnet.bnbchain.org',
      accounts,
    },
  },
  mocha: { timeout: 120000 },
};
