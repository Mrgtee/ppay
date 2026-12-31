// Read-only end-to-end pairing against the real WalletConnect relay.
// Uses a dedicated BSC testnet wallet fixture, never a production wallet.
import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { privateKeyToAccount } from "viem/accounts";
import { SignClient } from "@walletconnect/sign-client";

const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
const walletFile = process.env.PPAY_TEST_WALLETS_FILE;
if (!projectId || !/^[a-f0-9]{32}$/i.test(projectId) || !walletFile)
  throw Error(
    "WalletConnect project ID and dedicated testnet-wallet fixture required.",
  );
const origin = process.env.PPAY_TEST_ORIGIN || "http://127.0.0.1:3100";
if (
  origin !== "http://127.0.0.1:3100" &&
  origin !== "https://ppay-blond.vercel.app" &&
  origin !== "https://www.ppay.fun"
)
  throw Error("Use the verified Ppay origin.");
const fixture = JSON.parse(await readFile(walletFile, "utf8"));
const account = privateKeyToAccount(fixture.recipientKeys[0]);
const sample = JSON.parse(
  await readFile(
    new URL(
      "../packages/config/browser-production-standard-testnet.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
if (sample.recipient.toLowerCase() !== account.address.toLowerCase())
  throw Error("Unexpected test account.");
let client, browser, session;
const safe = (value) =>
  String(value)
    .replace(/wc:[^\s"']+/g, "[pairing credential]")
    .replaceAll(projectId, "[project ID]");
try {
  client = await SignClient.init({
    projectId,
    logger: "silent",
    metadata: {
      name: "Ppay testnet compatibility wallet",
      description: "Read-only automated WalletConnect test",
      url: "https://www.ppay.fun",
      icons: ["https://www.ppay.fun/apple-touch-icon.png"],
    },
  });
  let resolvePair, rejectPair;
  const paired = new Promise((resolve, reject) => {
    resolvePair = resolve;
    rejectPair = reject;
  });
  client.on("session_proposal", async ({ id, params }) => {
    try {
      const requested = Object.values(params.requiredNamespaces || {}).flatMap(
        (n) => n.chains || [],
      );
      if (requested.some((chain) => chain !== "eip155:97"))
        throw Error("Non-testnet chain requested.");
      const options = Object.values(params.optionalNamespaces || {}).concat(
        Object.values(params.requiredNamespaces || {}),
      );
      const methods = [...new Set(options.flatMap((n) => n.methods || []))];
      const events = [...new Set(options.flatMap((n) => n.events || []))];
      const { acknowledged } = await client.approve({
        id,
        namespaces: {
          eip155: {
            chains: ["eip155:97"],
            accounts: ["eip155:97:" + account.address],
            methods,
            events,
          },
        },
      });
      session = await acknowledged();
      resolvePair(session);
    } catch (e) {
      rejectPair(e);
    }
  });
  client.on("session_request", async ({ topic, id, params }) => {
    try {
      if (params.chainId !== "eip155:97") throw Error("Testnet only.");
      const { method, params: args } = params.request;
      let result;
      if (method === "eth_accounts" || method === "eth_requestAccounts")
        result = [account.address];
      else if (method === "eth_chainId") result = "0x61";
      else if (method === "eth_signTypedData_v4") {
        const [address, raw] = args,
          typed = JSON.parse(raw);
        if (
          address.toLowerCase() !== account.address.toLowerCase() ||
          !/decrypt/i.test(typed.primaryType)
        )
          throw Error("Only test decryption permits can be signed.");
        result = await account.signTypedData({
          domain: typed.domain,
          types: typed.types,
          primaryType: typed.primaryType,
          message: typed.message,
        });
      } else throw Error("Unexpected read-only wallet method: " + method);
      await client.respond({ topic, response: { id, jsonrpc: "2.0", result } });
    } catch (e) {
      await client.respond({
        topic,
        response: {
          id,
          jsonrpc: "2.0",
          error: { code: 4001, message: safe(e.message) },
        },
      });
    }
  });
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(safe(e.message)));
  await page.goto(origin + "/activity");
  await page
    .getByRole("button", { name: "Connect wallet", exact: true })
    .click();
  await page.getByRole("button", { name: /^WalletConnect$/i }).click();
  await page.getByText("Scan with your phone", { exact: true }).waitFor();
  await page.getByRole("button", { name: "OPEN", exact: true }).click();
  const copy = page.getByRole("button", { name: /copy/i });
  await copy.waitFor({ timeout: 30000 });
  await copy.click();
  const uri = await page.evaluate(() => navigator.clipboard.readText());
  if (!uri.startsWith("wc:"))
    throw Error("WalletConnect QR pairing URI was not generated.");
  console.log("Real WalletConnect QR pairing URI generated (not printed).");
  await client.pair({ uri });
  await Promise.race([
    paired,
    new Promise((_, reject) =>
      setTimeout(() => reject(Error("Pairing proposal timed out")), 60000),
    ),
  ]);
  await page
    .getByRole("button", { name: new RegExp(account.address.slice(0, 6), "i") })
    .waitFor({ timeout: 60000 });
  console.log("Independent testnet wallet paired through the actual relay.");
  await page.getByLabel("Look up batch or payment ID").fill(sample.paymentId);
  await page.getByRole("button", { name: "Look up", exact: true }).click();
  await page.getByText("Claimed", { exact: true }).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Reveal amount" }).click();
  await page.waitForFunction(
    () =>
      document
        .querySelector(".activity-amount")
        ?.textContent?.includes("0.23 cUSDC") ||
      !!document.querySelector(".notice.error"),
    {},
    { timeout: 90000 },
  );
  if (await page.locator(".notice.error").count())
    throw Error(
      safe((await page.locator(".notice.error").allTextContents()).join(" | ")),
    );
  if (errors.length) throw Error("Browser errors: " + errors.join(" | "));
  const evidence = {
    origin,
    chainId: 97,
    walletConnectPairing: true,
    recipientWallet: account.address,
    publicPaymentId: sample.paymentId,
    amountRevealed: "0.23 mock cUSDC",
    signedDecryptionPermit: true,
    noPaymentSent: true,
  };
  await writeFile(
    new URL(
      origin === "https://www.ppay.fun"
        ? "../packages/config/walletconnect-custom-domain-testnet.json"
        : "../packages/config/walletconnect-testnet.json",
      import.meta.url,
    ),
    JSON.stringify(evidence, null, 2) + "\n",
    { flag: "wx" },
  );
  console.log(
    "WalletConnect recipient signed the decryption permit and revealed the actual 0.23 mock cUSDC. No transfer sent.",
  );
} catch (error) {
  console.error(safe(error.message));
  process.exitCode = 1;
} finally {
  if (client && session)
    await client
      .disconnect({
        topic: session.topic,
        reason: { code: 6000, message: "Test complete" },
      })
      .catch(() => {});
  if (browser) await browser.close();
  if (client) await client.core.relayer.transportClose().catch(() => {});
}
process.exit(process.exitCode || 0);
