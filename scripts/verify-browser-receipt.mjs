import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { privateKeyToAccount } from "viem/accounts";
import { createPublicClient, http, hexToString, verifyMessage } from "viem";
import { bscTestnet } from "viem/chains";
import {
  installTestWallet,
  connectTestWallet,
} from "./test-wallet-browser.mjs";
const file = process.env.PPAY_TEST_WALLETS_FILE;
if (!file) throw Error("Provide a dedicated testnet wallet fixture.");
const keys = JSON.parse(await readFile(file, "utf8"));
const account = privateKeyToAccount(keys.recipientKeys[0]);
const origin = process.env.PPAY_TEST_ORIGIN || "http://127.0.0.1:3100";
const targetUrl = new URL(origin);
if (
  targetUrl.origin !== origin ||
  !(
    origin === "http://127.0.0.1:3100" ||
    (targetUrl.protocol === "https:" &&
      targetUrl.hostname.endsWith(".vercel.app"))
  )
)
  throw Error("Use local or verified Vercel origin.");
const report = process.env.PPAY_TEST_REPORT || "browser-protected-testnet.json";
if (!/^browser-[a-z0-9-]+-testnet\.json$/.test(report))
  throw Error("Invalid report filename.");
const path = new URL("../packages/config/" + report, import.meta.url);
const evidence = JSON.parse(await readFile(path, "utf8"));
const manifest = JSON.parse(
  await readFile(
    new URL("../packages/config/bsc-testnet.json", import.meta.url),
    "utf8",
  ),
);
const client = createPublicClient({
  chain: bscTestnet,
  transport: http("https://bsc-testnet.bnbchain.org"),
});
if (
  (await client.getChainId()) !== 97 ||
  account.address.toLowerCase() !==
    (evidence.recipient || evidence.transactions.at(-1).sender).toLowerCase()
)
  throw Error("Wrong testnet or test account.");
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ acceptDownloads: true });
  await page.exposeBinding(
    "ppayReceiptWallet",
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
      if (method === "eth_signTypedData_v4") {
        const [addr, raw] = params;
        const x = JSON.parse(raw);
        if (
          addr.toLowerCase() !== account.address.toLowerCase() ||
          !/decrypt/i.test(x.primaryType)
        )
          throw Error("Not a decryption permit.");
        return account.signTypedData({
          domain: x.domain,
          types: x.types,
          primaryType: x.primaryType,
          message: x.message,
        });
      }
      if (method === "personal_sign") {
        const [raw, addr] = params;
        const message = hexToString(raw),
          receipt = JSON.parse(message);
        if (
          addr.toLowerCase() !== account.address.toLowerCase() ||
          receipt.type !== "Ppay payment receipt v1" ||
          receipt.chainId !== 97 ||
          receipt.paymentId !== evidence.paymentId ||
          receipt.contract.toLowerCase() !== manifest.address.toLowerCase()
        )
          throw Error("Unexpected attestation.");
        return account.signMessage({ message });
      }
      throw Error("Unsupported read-only test wallet request " + method);
    },
  );
  await installTestWallet(page.context(), "ppayReceiptWallet");
  await page.goto(origin + "/activity");
  await connectTestWallet(page, account.address);
  await page.getByLabel("Look up batch or payment ID").fill(evidence.paymentId);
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
    { timeout: 60000 },
  );
  if (await page.locator(".notice.error").count())
    throw Error(
      (await page.locator(".notice.error").allTextContents()).join(" | "),
    );
  console.log("Recipient Activity amount verified.");
  const downloadPromise = page.waitForEvent("download", { timeout: 60000 });
  const errorPromise = page
    .locator(".notice.error")
    .waitFor({ timeout: 60000 })
    .then(async () => {
      throw Error(
        (await page.locator(".notice.error").allTextContents()).join(" | "),
      );
    });
  await page.getByRole("button", { name: "Download signed receipt" }).click();
  const dl = await Promise.race([downloadPromise, errorPromise]);
  const receipt = JSON.parse(await readFile(await dl.path(), "utf8"));
  if (
    receipt.amountBaseUnits !== "230000" ||
    receipt.paymentId !== evidence.paymentId ||
    receipt.status !== "claimed" ||
    !(await verifyMessage({
      address: receipt.attestedBy,
      message: receipt.signedMessage,
      signature: receipt.signature,
    }))
  )
    throw Error("Downloaded receipt did not verify.");
  evidence.activityVerified = true;
  evidence.recipientActivityVerified = true;
  evidence.signedReceiptVerified = true;
  await writeFile(path, JSON.stringify(evidence, null, 2) + "\n");
  console.log(
    "Receipt downloaded, amount and wallet signature verified. No payment was sent.",
  );
} finally {
  await browser.close();
}
