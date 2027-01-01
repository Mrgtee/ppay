import {
  createPublicClient,
  createWalletClient,
  http,
  getAddress,
  isAddress,
  parseAbi,
  formatUnits,
  parseUnits,
  type Address,
  type Hex,
  type WalletClient,
} from "viem";
import { bscTestnet } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { deployment } from "./deployment";
import { escrowAbi } from "./escrow-abi";
import { prepareEncryptedTransfer } from "./operator-approval";

export const RPC =
  process.env.NEXT_PUBLIC_BSC_RPC || "https://bsc-testnet.bnbchain.org";
export const LOG_RPC =
  process.env.NEXT_PUBLIC_BSC_LOG_RPC ||
  "https://bsc-testnet-rpc.publicnode.com";
export const logClient = createPublicClient({
  chain: bscTestnet,
  transport: http(LOG_RPC, { timeout: 18000, retryCount: 1 }),
});
export const TOKEN = getAddress("0xbd875fbc6048461f703691793049da082cef9e78");
export const UNDERLYING = getAddress(
  "0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc",
);
const raw = process.env.NEXT_PUBLIC_ESCROW_ADDRESS || deployment.address;
export const ESCROW = isAddress(raw) ? getAddress(raw) : undefined;
export const START_BLOCK = BigInt(
  process.env.NEXT_PUBLIC_ESCROW_START_BLOCK || deployment.blockNumber,
);
export const client = createPublicClient({
  chain: bscTestnet,
  transport: http(RPC, { timeout: 18000, retryCount: 1 }),
});
export const tokenAbi = parseAbi([
  "function confidentialBalanceOf(address) view returns (bytes32)",
  "function isOperator(address,address) view returns (bool)",
  "function setOperator(address,uint48)",
]);
export const mockAbi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function mint(address,uint256)",
]);
export const claimTypes = {
  Claim: [
    { name: "paymentId", type: "bytes32" },
    { name: "recipient", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint64" },
  ],
} as const;

export function requireEscrow(): Address {
  if (!ESCROW)
    throw Error("The testnet escrow address is not configured correctly.");
  return ESCROW;
}
export function amountUnits(value: string) {
  if (!/^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,6})?$/.test(value.trim()))
    throw Error("Enter an amount with up to six decimal places.");
  const amount = parseUnits(value.trim(), 6);
  if (amount <= 0n || amount > 1_000_000_000_000n)
    throw Error("Use a positive amount of up to 1,000,000 test cUSDC.");
  return amount;
}
export function money(units: bigint) {
  const value = formatUnits(units, 6);
  const [whole, decimal = ""] = value.split(".");
  return (
    whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + decimal.padEnd(2, "0")
  );
}
export async function getWallet(address: Address) {
  const [{ getAccount, getWalletClient }, { walletConfig }] = await Promise.all(
    [import("wagmi/actions"), import("./wallet-config")],
  );
  const selected = getAccount(walletConfig);
  if (
    !selected.isConnected ||
    !selected.connector ||
    !selected.address ||
    selected.address.toLowerCase() !== address.toLowerCase()
  ) {
    throw Error("Your connected wallet changed. Connect it again.");
  }
  if (selected.chainId !== bscTestnet.id)
    throw Error("Switch your wallet to BSC testnet first.");
  const wallet = await getWalletClient(walletConfig, {
    account: address,
    chainId: bscTestnet.id,
    connector: selected.connector,
  });
  const current = getAccount(walletConfig);
  if (
    current.connector?.uid !== selected.connector.uid ||
    current.address?.toLowerCase() !== address.toLowerCase() ||
    (await wallet.getChainId()) !== bscTestnet.id
  ) {
    throw Error(
      "Your connected wallet or network changed. Check your wallet before continuing.",
    );
  }
  return wallet;
}
export async function getSdk(walletClient: WalletClient) {
  const [{ ZamaSDK }, { web }, { createConfig }, { bscTestnet: fheChain }] =
    await Promise.all([
      import("@zama-fhe/sdk"),
      import("@zama-fhe/sdk/web"),
      import("@zama-fhe/sdk/viem"),
      import("@zama-fhe/sdk/chains"),
    ]);
  return new ZamaSDK(
    createConfig({
      chains: [{ ...fheChain, network: RPC }],
      publicClient: client,
      walletClient,
      relayers: { 97: web() },
    }),
  );
}
export function getLinkWallet(key: Hex) {
  return createWalletClient({
    account: privateKeyToAccount(key),
    chain: bscTestnet,
    transport: http(RPC),
  });
}
export async function batchState(id: Hex) {
  return client.readContract({
    address: requireEscrow(),
    abi: escrowAbi,
    functionName: "getBatch",
    args: [id],
  });
}
export async function paymentState(id: Hex) {
  return client.readContract({
    address: requireEscrow(),
    abi: escrowAbi,
    functionName: "getPayment",
    args: [id],
  });
}
export async function waitForTx(hash: Hex) {
  const receipt = await client.waitForTransactionReceipt({
    hash,
    confirmations: 1,
    timeout: 120000,
  });
  if (receipt.status !== "success")
    throw Error("The transaction reverted. No confirmation was recorded.");
  return receipt;
}
export async function prepareTokenTransfer<T>(
  account: Address,
  operator: Address,
  isCurrent: () => boolean,
  encrypt: () => Promise<T>,
  onApproval: () => void,
) {
  return prepareEncryptedTransfer({
    encrypt,
    assertCurrent: () => {
      if (!isCurrent())
        throw Error(
          "Your connected wallet changed. Review the transfer again.",
        );
    },
    chainTimestamp: async () => (await client.getBlock()).timestamp,
    approve: async (until) => {
      onApproval();
      const wc = await getWallet(account);
      const hash = await wc.writeContract({
        account,
        chain: wc.chain,
        address: TOKEN,
        abi: tokenAbi,
        functionName: "setOperator",
        args: [operator, until],
      });
      await waitForTx(hash);
    },
    isApproved: () =>
      client.readContract({
        address: TOKEN,
        abi: tokenAbi,
        functionName: "isOperator",
        args: [account, operator],
      }),
  });
}
export async function verifyResult(wallet: WalletClient, check: Hex) {
  const sdk = await getSdk(wallet);
  try {
    const result = await sdk.decryption.decryptPublicValues([check]);
    const value = result.clearValues[check];
    if (typeof value !== "boolean")
      throw Error("The network did not return a valid settlement check.");
    return { value, proof: result.decryptionProof };
  } finally {
    sdk.terminate();
  }
}
export async function decryptAmount(
  wallet: WalletClient,
  handle: Hex,
  contract: Address,
) {
  if (/^0x0{64}$/.test(handle)) return 0n;
  const sdk = await getSdk(wallet);
  try {
    const result = await sdk.decryption.decryptValues([
      { encryptedValue: handle, contractAddress: contract },
    ]);
    const amount = result[handle];
    if (typeof amount !== "bigint")
      throw Error("The network did not return a valid amount.");
    return amount;
  } finally {
    sdk.terminate();
  }
}
export function errorText(error: unknown) {
  if (error && typeof error === "object") {
    if ("code" in error && error.code === 4001)
      return "You declined the wallet request. Nothing new was confirmed.";
    const reason = [
      error instanceof Error ? error.message : "",
      "shortMessage" in error ? String(error.shortMessage) : "",
      "details" in error ? String(error.details) : "",
    ].join(" ");
    if (/ERC7984UnauthorizedSpender|0x79f2cb38/i.test(reason))
      return "The temporary token approval expired or was revoked. Review the transfer and confirm again.";
    if ("shortMessage" in error && typeof error.shortMessage === "string")
      return error.shortMessage.slice(0, 180);
    if (error instanceof Error)
      return error.message.split("\n")[0].slice(0, 180);
  }
  return "Something went wrong. Check Activity before retrying.";
}
export const batchNames = [
  "Not found",
  "Verifying funding",
  "Funded",
  "Funding failed",
  "Verifying refund",
  "Refund incomplete",
  "Refunded",
];
export const paymentNames = [
  "Not found",
  "Ready to claim",
  "Verifying claim",
  "Claim incomplete",
  "Claimed",
  "Verifying recovery",
  "Recovery incomplete",
  "Recovered",
];
export const explorer = (hash: Hex) => "https://testnet.bscscan.com/tx/" + hash;
