// Testnet only, restricted to the Ppay collection and mock token operator calls.
import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import {
  createWalletClient,
  createPublicClient,
  http,
  toFunctionSelector,
} from "viem";
import { bscTestnet } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import {
  installTestWallet,
  connectTestWallet,
} from "./test-wallet-browser.mjs";

const manifest = JSON.parse(
  await readFile(
    new URL("../packages/config/collect-bsc-testnet.json", import.meta.url),
  ),
);
const previous = JSON.parse(
  await readFile(
    new URL(
      "../packages/config/collect-rehearsal-testnet.json",
      import.meta.url,
    ),
  ),
);
const { recipientKeys } = JSON.parse(
  await readFile(process.env.PPAY_TEST_WALLETS_FILE),
);
const accounts = [
  privateKeyToAccount(process.env.PPAY_DEPLOYER_PRIVATE_KEY),
  ...recipientKeys.slice(0, 2).map(privateKeyToAccount),
];
const rpc = process.env.BSC_TESTNET_RPC || "https://bsc-testnet.bnbchain.org";
const chain = createPublicClient({ chain: bscTestnet, transport: http(rpc) });
if ((await chain.getChainId()) !== 97 || manifest.chainId !== 97)
  throw Error("BSC testnet only");
const origin = "http://127.0.0.1:3100";
const evidencePath = new URL(
  "../packages/config/browser-collect-testnet.json",
  import.meta.url,
);
const evidence = {
  chainId: 97,
  contract: manifest.address,
  origin: "local production build",
  transactions: [],
  checks: {},
};
await writeFile(evidencePath, JSON.stringify(evidence, null, 2) + "\n", {
  flag: "wx",
});
const save = () =>
  writeFile(evidencePath, JSON.stringify(evidence, null, 2) + "\n");
const browser = await chromium.launch({ headless: true });
const selectors = new Set(
  [
    "createCollection(bytes32,uint64,bytes32,bytes)",
    "contribute(bytes32,bytes32,bytes)",
    "close(bytes32)",
    "finalize(bytes32,bool,bytes)",
    "withdraw(bytes32)",
    "finalizePayout(bytes32,uint32,bool,bytes)",
  ].map(toFunctionSelector),
);
async function makePage(account) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const wc = createWalletClient({
    account,
    chain: bscTestnet,
    transport: http(rpc),
  });
  await ctx.exposeBinding(
    "ppayCollectWallet",
    async (_, { method, params = [] }) => {
      if (method === "eth_accounts" || method === "eth_requestAccounts")
        return [account.address];
      if (method === "eth_chainId") return "0x61";
      if (method === "wallet_requestPermissions")
        return [
          {
            parentCapability: "eth_accounts",
            caveats: [
              { type: "restrictReturnedAccounts", value: [account.address] },
            ],
          },
        ];
      if (method === "wallet_revokePermissions") return null;
      if (method === "wallet_switchEthereumChain") {
        if (params[0]?.chainId !== "0x61") throw Error("Testnet only");
        return null;
      }
      if (method === "eth_sendTransaction") {
        const [tx] = params;
        if (
          tx.from?.toLowerCase() !== account.address.toLowerCase() ||
          BigInt(tx.value || 0) !== 0n
        )
          throw Error("Unexpected sender/value");
        const selector = tx.data?.slice(0, 10);
        const collection =
          tx.to?.toLowerCase() === manifest.address.toLowerCase() &&
          selectors.has(selector);
        const operator =
          tx.to?.toLowerCase() === manifest.token.toLowerCase() &&
          selector === toFunctionSelector("setOperator(address,uint48)") &&
          tx.data.slice(34, 74).toLowerCase() ===
            manifest.address.slice(2).toLowerCase();
        if (!collection && !operator)
          throw Error("Unexpected test transaction");
        const hash = await wc.sendTransaction({
          to: tx.to,
          data: tx.data,
          value: 0n,
        });
        evidence.transactions.push({ sender: account.address, hash });
        await save();
        console.log("Browser submitted", hash);
        return hash;
      }
      if (method === "eth_signTypedData_v4") {
        const data = JSON.parse(params[1]);
        if (
          params[0].toLowerCase() !== account.address.toLowerCase() ||
          !/decrypt/i.test(data.primaryType)
        )
          throw Error("Only authorized test decryption permits");
        return account.signTypedData({
          domain: data.domain,
          types: data.types,
          primaryType: data.primaryType,
          message: data.message,
        });
      }
      if (
        method.startsWith("eth_get") ||
        ["eth_call", "eth_estimateGas", "eth_blockNumber"].includes(method)
      )
        return chain.request({ method, params });
      throw Error("Unsupported wallet method " + method);
    },
  );
  await installTestWallet(ctx, "ppayCollectWallet");
  return ctx.newPage();
}
async function open(page, account, path) {
  await page.goto(origin + path);
  await connectTestWallet(page, account.address);
}
async function waitText(page, text, timeout = 120000) {
  await page.waitForFunction(
    (t) =>
      document.body.innerText.includes(t) ||
      !!document.querySelector(".notice.error"),
    text,
    { timeout },
  );
  const error = await page.locator(".notice.error").allTextContents();
  if (error.length) throw Error(error.join(" | "));
}
async function click(page, name) {
  await page.getByRole("button", { name, exact: true }).click();
}
try {
  const [owner, alice, bob] = await Promise.all(accounts.map(makePage));
  await open(owner, accounts[0], "/collect");
  await owner.getByLabel("Funding target (cUSDC)").fill("0.08");
  await owner.getByLabel("Funding window").selectOption("300");
  await click(owner, "Review collection");
  await click(owner, "Create encrypted collection");
  await owner.waitForURL(/\/collect\/0x[0-9a-fA-F]{64}$/, { timeout: 120000 });
  const path = new URL(owner.url()).pathname;
  const id = path.split("/").pop();
  evidence.collection = id;
  await save();
  await waitText(owner, "Accepting contributions");
  await click(owner, "Reveal target");
  await waitText(owner, "0.08");
  for (const [page, account, amount] of [
    [alice, accounts[1], "0.03"],
    [bob, accounts[2], "0.07"],
  ]) {
    await open(page, account, path);
    await waitText(page, "Accepting contributions");
    await page.getByLabel("Contribution (cUSDC)").fill(amount);
    await click(page, "Review contribution");
    await click(page, "Confirm contribution");
    await waitText(page, "Contribution transaction confirmed");
    await click(page, "Reveal with wallet");
    await waitText(page, "Amount revealed only in this browser.");
    if (
      !(await page.locator(".collect-private").last().innerText()).includes(
        amount,
      )
    )
      throw Error("Incorrect credited amount");
    if (await page.getByRole("button", { name: "Reveal target" }).count())
      throw Error("Unauthorized target control");
  }
  evidence.checks.creatorAndIndependentContributors = true;
  await save();
  console.log("Waiting for collection deadline");
  await owner.waitForFunction(
    () => document.body.innerText.includes("Funding window closed"),
    {},
    { timeout: 420000 },
  );
  await click(owner, "Close funding window");
  await waitText(owner, "Awaiting proof");
  await click(owner, "Verify collection outcome");
  await waitText(owner, "Target reached");
  await click(owner, "Reveal with wallet");
  await waitText(owner, "Amount revealed only in this browser.");
  if (
    !(await owner.locator(".collect-private").nth(1).innerText()).includes(
      "0.10",
    )
  )
    throw Error("Wrong aggregate");
  await click(owner, "Withdraw pool");
  await waitText(owner, "Verifying payout");
  await click(owner, "Verify payout");
  await waitText(owner, "The beneficiary’s payout has been verified onchain.");
  evidence.checks.successfulPayoutThroughBrowser = true;
  const failed = "/collect/" + previous.collections.unsuccessful.id;
  await open(alice, accounts[1], failed);
  await waitText(alice, "Your refund was verified onchain.");
  await open(bob, accounts[2], failed);
  await waitText(bob, "Your refund was verified onchain.");
  evidence.checks.independentRefundViews = true;
  await open(owner, accounts[0], "/collect");
  await click(owner, "Find collections");
  await waitText(owner, id.slice(0, 12));
  evidence.checks.onchainHistory = true;
  await save();
  for (const { hash } of evidence.transactions) {
    const receipt = await chain.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success")
      throw Error("Browser transaction reverted");
  }
  evidence.checks.confirmedTransactions = true;
  await save();
  console.log("Collection browser rehearsal complete");
} finally {
  await browser.close();
}
