// Dedicated BSC testnet accounts only. The browser sees a test EIP-1193 interface;
// signing stays in this Node process. No private key is injected into the product.
import { chromium } from "@playwright/test";
import { readFile, writeFile, access } from "node:fs/promises";
import { createWalletClient, createPublicClient, http } from "viem";
import { bscTestnet } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import {
  installTestWallet,
  connectTestWallet,
} from "./test-wallet-browser.mjs";

const key = process.env.PPAY_DEPLOYER_PRIVATE_KEY,
  walletFile = process.env.PPAY_TEST_WALLETS_FILE;
if (!key || !walletFile)
  throw Error(
    "Configure dedicated testnet accounts and a local recipient-wallet file.",
  );
const testWallets = JSON.parse(await readFile(walletFile, "utf8"));
const sender = privateKeyToAccount(key),
  recipient = privateKeyToAccount(testWallets.recipientKeys[0]);
const manifest = JSON.parse(
  await readFile(
    new URL("../packages/config/bsc-testnet.json", import.meta.url),
  ),
);
const rpc = process.env.BSC_TESTNET_RPC || "https://bsc-testnet.bnbchain.org";
const chain = createPublicClient({ chain: bscTestnet, transport: http(rpc) });
if ((await chain.getChainId()) !== 97 || manifest.chainId !== 97)
  throw Error("BSC testnet only.");
const allowed = new Set([
  manifest.address.toLowerCase(),
  manifest.token.toLowerCase(),
  "0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc",
]);
const browser = await chromium.launch({ headless: true });
const origin = process.env.PPAY_TEST_ORIGIN || "http://127.0.0.1:3100";
const targetUrl = new URL(origin);
if (
  targetUrl.origin !== origin ||
  !(
    origin === "http://127.0.0.1:3100" ||
    origin === "https://www.ppay.fun" ||
    (targetUrl.protocol === "https:" &&
      targetUrl.hostname.endsWith(".vercel.app"))
  )
)
  throw Error("Use the local or verified Ppay HTTPS origin.");
const reportName = process.env.PPAY_TEST_REPORT;
if (reportName && !/^browser-[a-z0-9-]+-testnet\.json$/.test(reportName))
  throw Error("Invalid test evidence filename.");
const defaultReport =
  process.env.PPAY_TEST_PROTECTED === "1"
    ? "browser-protected-testnet.json"
    : "browser-testnet.json";
const evidencePath = new URL(
  "../packages/config/" + (reportName || defaultReport),
  import.meta.url,
);
try {
  await access(evidencePath);
  throw Error("Evidence already exists; check before running a fresh payment.");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const pendingPath = process.env.PPAY_TEST_PENDING_LOG;
if (pendingPath)
  await writeFile(
    pendingPath,
    JSON.stringify({ origin, transactions: [] }, null, 2) + "\n",
    { flag: "wx", mode: 0o600 },
  );
const txs = [];
const diagnostics = [];
const earlierRequests = [];
let secret,
  unlockCode,
  leak = false;
const protectedMode = process.env.PPAY_TEST_PROTECTED === "1";
async function makePage(account) {
  const context = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 1280, height: 900 },
  });
  const wc = createWalletClient({
    account,
    chain: bscTestnet,
    transport: http(rpc),
  });
  await context.exposeBinding(
    "ppayTestWallet",
    async (_source, { method, params = [] }) => {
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
          !allowed.has(tx.to?.toLowerCase()) ||
          BigInt(tx.value || 0) !== 0n
        )
          throw Error("Unexpected test transaction");
        const hash = await wc.sendTransaction({
          to: tx.to,
          data: tx.data,
          value: 0n,
        });
        txs.push({ sender: account.address, hash });
        if (pendingPath)
          await writeFile(
            pendingPath,
            JSON.stringify({ origin, transactions: txs }, null, 2) + "\n",
          );
        console.log("Browser submitted", hash);
        return hash;
      }
      if (method === "eth_signTypedData_v4") {
        if (params[0].toLowerCase() !== account.address.toLowerCase())
          throw Error("Unexpected signer");
        const data = JSON.parse(params[1]);
        if (!/decrypt/i.test(data.primaryType))
          throw Error("Only test decryption permits can be signed");
        return account.signTypedData({
          domain: data.domain,
          types: data.types,
          primaryType: data.primaryType,
          message: data.message,
        });
      }
      if (
        method.startsWith("eth_get") ||
        method === "eth_call" ||
        method === "eth_estimateGas" ||
        method === "eth_blockNumber"
      )
        return chain.request({ method, params });
      throw Error("Unsupported test wallet request " + method);
    },
  );
  await installTestWallet(context, "ppayTestWallet");
  const page = await context.newPage();
  page.on("request", (r) => {
    if (!secret) earlierRequests.push(r.url() + "\n" + (r.postData() || ""));
    if (
      [secret, unlockCode].some(
        (value) =>
          value && (r.url().includes(value) || r.postData()?.includes(value)),
      )
    )
      leak = true;
  });
  page.on("pageerror", (e) => diagnostics.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") diagnostics.push(m.text().slice(0, 200));
  });
  return { context, page };
}
try {
  const a = await makePage(sender);
  if (protectedMode) {
    await a.page.goto(origin + "/wallet");
    await connectTestWallet(a.page, sender.address);
    await a.page.getByLabel("Amount of mock USDC").fill("1");
    for (const action of ["Mint test USDC", "Shield into cUSDC"]) {
      await a.page.getByRole("button", { name: action }).click();
      await a.page.waitForFunction(
        () =>
          document.body.innerText.includes("Confirmed on BSC testnet.") ||
          !!document.querySelector(".notice.error"),
        {},
        { timeout: 120000 },
      );
      if (await a.page.locator(".notice.error").count())
        throw Error(
          action +
            ": " +
            (await a.page.locator(".notice.error").allTextContents()).join(
              " | ",
            ),
        );
    }
    console.log("Wallet mint and shield completed in browser.");
  }
  await a.page.goto(origin + "/send");
  await connectTestWallet(a.page, sender.address);
  await a.page.getByLabel("Amount", { exact: true }).fill("0.23");
  if (protectedMode) {
    await a.page.getByLabel("Link expires after").selectOption("300");
    await a.page
      .getByLabel("Private note", { exact: false })
      .fill("Test payment note");
    await a.page
      .getByLabel("Protect links with a separate unlock code", { exact: false })
      .check();
  }
  await a.page
    .getByRole("button", { name: "Review payment", exact: false })
    .click();
  await a.page.getByRole("button", { name: "Fund and verify" }).click();
  try {
    await a.page.waitForFunction(
      () =>
        document.body.innerText.includes("Your payments are funded.") ||
        !!document.querySelector(".notice.error"),
      {},
      { timeout: 120000 },
    );
    if (await a.page.locator(".notice.error").count())
      throw Error("Funding step error");
  } catch {
    throw Error(
      "Funding browser step: " +
        (await a.page.locator(".notice").allTextContents())
          .join(" | ")
          .slice(0, 500),
    );
  }
  await a.page.getByRole("button", { name: "Copy link" }).click();
  const url = await a.page.evaluate(() => navigator.clipboard.readText());
  const link = new URL(url);
  if (
    link.origin !== origin ||
    !(protectedMode
      ? link.hash.startsWith("#p1.")
      : /^#0x[0-9a-f]{64}$/i.test(link.hash))
  )
    throw Error("Invalid copied link.");
  secret = link.hash.slice(1);
  if (protectedMode) {
    await a.page.getByRole("button", { name: "Copy unlock code" }).click();
    unlockCode = await a.page.evaluate(() => navigator.clipboard.readText());
    if (!/^[A-Za-z0-9_-]{43}$/.test(unlockCode) || secret.includes(unlockCode))
      throw Error("Invalid separate code");
  }
  if (
    earlierRequests.some((r) =>
      [secret, unlockCode].some((k) => k && r.includes(k)),
    )
  )
    leak = true;
  earlierRequests.length = 0;
  const b = await makePage(recipient);
  await b.page.goto(url);
  await connectTestWallet(b.page, recipient.address);
  if (protectedMode) {
    const field = b.page.getByLabel("Unlock code", { exact: true });
    await field.fill("A".repeat(43));
    await b.page.getByRole("button", { name: "Unlock payment" }).click();
    await b.page
      .getByText("The unlock code does not match this link.")
      .waitFor();
    await field.fill(unlockCode);
    await b.page.getByRole("button", { name: "Unlock payment" }).click();
    await b.page.getByText("Test payment note").waitFor();
  }
  await b.page
    .getByRole("button", { name: "Reveal amount" })
    .waitFor({ timeout: 30000 });
  await b.page.getByRole("button", { name: "Reveal amount" }).click();
  await b.page
    .getByText("0.23", { exact: false })
    .first()
    .waitFor({ timeout: 60000 });
  await b.page
    .getByRole("button", { name: "Claim payment", exact: true })
    .click();
  try {
    await b.page.waitForFunction(
      () =>
        document.body.innerText.includes("Payment claimed.") ||
        !!document.querySelector(".notice.error"),
      {},
      { timeout: 120000 },
    );
    if (await b.page.locator(".notice.error").count())
      throw Error("Claim step error");
  } catch {
    throw Error(
      "Claim browser step: " +
        (await b.page.locator(".notice").allTextContents())
          .join(" | ")
          .slice(0, 500),
    );
  }
  if (protectedMode) {
    await b.page.goto(origin + "/activity");
    await connectTestWallet(b.page, recipient.address);
    await b.page
      .getByLabel("Look up batch or payment ID")
      .fill(link.pathname.split("/").at(-1));
    await b.page.getByRole("button", { name: "Look up", exact: true }).click();
    await b.page
      .getByText("Claimed", { exact: true })
      .waitFor({ timeout: 30000 });
    await b.page.getByRole("button", { name: "Reveal amount" }).click();
    await b.page
      .locator(".activity-amount")
      .filter({ hasText: "0.23 cUSDC" })
      .waitFor({ timeout: 60000 });
    console.log(
      "Activity independently confirmed and decrypted receipt amount.",
    );
  }
  await a.page.goto(origin + "/activity");
  await connectTestWallet(a.page, sender.address);
  await a.page
    .getByLabel("Look up batch or payment ID")
    .fill(link.pathname.split("/").at(-1));
  await a.page.getByRole("button", { name: "Look up", exact: true }).click();
  await a.page
    .getByText("Claimed", { exact: true })
    .waitFor({ timeout: 30000 });
  await a.page.getByRole("button", { name: "Reveal amount" }).click();
  await a.page
    .locator(".activity-amount")
    .filter({ hasText: "0.23 cUSDC" })
    .waitFor({ timeout: 60000 });
  console.log(
    "Sender activity independently confirmed the claimed payment and decrypted amount.",
  );
  if (leak || b.page.url().includes(secret))
    throw Error("Claim credential was not confined to browser memory.");
  const evidence = {
    chainId: 97,
    origin,
    senderActivityVerified: true,
    recipientActivityVerified: protectedMode,
    amount: "0.23 mock cUSDC",
    paymentId: link.pathname.split("/").at(-1),
    funded: true,
    claimed: true,
    fragmentRemoved: true,
    credentialLeakDetected: false,
    protectedMode,
    transactions: txs,
    walletInterface: "Local EIP-1193 test adapter; real testnet transactions",
  };
  await writeFile(evidencePath, JSON.stringify(evidence, null, 2) + "\n", {
    flag: "wx",
  });
  console.log(
    "Browser send, copy, reveal and claim passed. No credential leak.",
  );
} finally {
  console.log(
    "Browser diagnostics",
    diagnostics.map((s) =>
      [secret, unlockCode]
        .filter(Boolean)
        .reduce((text, key) => text.replaceAll(key, "[redacted]"), s),
    ),
  );
  await browser.close();
}
