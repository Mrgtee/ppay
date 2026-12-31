// Exercises the recipient's actual withdrawal flow using a dedicated BSC
// testnet account. Only the mock confidential token can receive transactions.
import { chromium } from "@playwright/test";
import { readFile, writeFile, access } from "node:fs/promises";
import {
  createWalletClient,
  createPublicClient,
  http,
  parseAbi,
  parseAbiItem,
  parseEventLogs,
} from "viem";
import { bscTestnet } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import {
  installTestWallet,
  connectTestWallet,
} from "./test-wallet-browser.mjs";

const fixture = process.env.PPAY_TEST_WALLETS_FILE;
if (!fixture) throw Error("Configure the dedicated recipient wallet fixture.");
const account = privateKeyToAccount(
  JSON.parse(await readFile(fixture, "utf8")).recipientKeys[0],
);
const manifest = JSON.parse(
  await readFile(
    new URL("../packages/config/bsc-testnet.json", import.meta.url),
  ),
);
const target = manifest.token;
const underlying = "0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc";
const rpc = process.env.BSC_TESTNET_RPC || "https://bsc-testnet.bnbchain.org";
const client = createPublicClient({ chain: bscTestnet, transport: http(rpc) });
const wallet = createWalletClient({
  account,
  chain: bscTestnet,
  transport: http(rpc),
});
if ((await client.getChainId()) !== 97 || manifest.chainId !== 97)
  throw Error("Testnet only.");
const origin = process.env.PPAY_TEST_ORIGIN || "http://127.0.0.1:3100";
if (
  origin !== "http://127.0.0.1:3100" &&
  origin !== "https://ppay-blond.vercel.app" &&
  origin !== "https://www.ppay.fun"
)
  throw Error("Use only the Ppay local or verified public origin.");
const evidence = new URL(
  "../packages/config/browser-withdrawal-testnet.json",
  import.meta.url,
);
const existing =
  process.env.PPAY_VERIFY_WITHDRAWAL === "1"
    ? JSON.parse(await readFile(evidence, "utf8"))
    : undefined;
if (existing) {
  if (existing.recipient.toLowerCase() !== account.address.toLowerCase())
    throw Error("The recorded withdrawal belongs to a different test wallet.");
} else {
  try {
    await access(evidence);
    throw Error("Evidence already exists; no new withdrawal is needed.");
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
}
const amount = 50000n;
const ordinary = () =>
  client.readContract({
    address: underlying,
    abi: parseAbi(["function balanceOf(address) view returns (uint256)"]),
    functionName: "balanceOf",
    args: [account.address],
  });
const before = await ordinary();
const txs = [];
const pendingPath = process.env.PPAY_TEST_PENDING_LOG;
if (pendingPath)
  await writeFile(pendingPath, JSON.stringify({ transactions: [] }), {
    flag: "wx",
    mode: 0o600,
  });
const browser = await chromium.launch({ headless: true });
let interrupted = false;
let allowFinalization = false;
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  await context.exposeBinding(
    "ppayWithdrawalWallet",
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
      if (method === "eth_sendTransaction") {
        if (existing)
          throw Error("Read-only replay must not submit a transaction.");
        const [tx] = params;
        if (
          tx.from?.toLowerCase() !== account.address.toLowerCase() ||
          tx.to?.toLowerCase() !== target.toLowerCase() ||
          BigInt(tx.value || 0) !== 0n ||
          txs.length >= 2
        )
          throw Error("Unexpected test withdrawal transaction.");
        if (txs.length === 1 && !allowFinalization) {
          interrupted = true;
          throw Error("Test interrupted the finalization wallet prompt.");
        }
        const hash = await wallet.sendTransaction({
          to: tx.to,
          data: tx.data,
          value: 0n,
        });
        txs.push(hash);
        if (pendingPath)
          await writeFile(pendingPath, JSON.stringify({ transactions: txs }));
        console.log("Mock withdrawal transaction", hash);
        return hash;
      }
      if (method === "eth_signTypedData_v4") {
        if (params[0].toLowerCase() !== account.address.toLowerCase())
          throw Error("Unexpected signer.");
        const data = JSON.parse(params[1]);
        if (!/decrypt/i.test(data.primaryType))
          throw Error("Only test decryption permits are allowed.");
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
        return client.request({ method, params });
      throw Error("Unsupported test wallet request " + method);
    },
  );
  await installTestWallet(context, "ppayWithdrawalWallet");
  const page = await context.newPage();
  await page.goto(origin + "/wallet");
  await connectTestWallet(page, account.address);
  if (existing) {
    const request = existing.transactions[0].hash;
    const final = existing.transactions[1].hash;
    await page
      .getByText("Resume an interrupted withdrawal", { exact: true })
      .click();
    await page.getByLabel("Original unwrap transaction hash").fill(request);
    await page
      .getByLabel("I understand the withdrawn amount will be public.")
      .check();
    await page.getByRole("button", { name: "Resume withdrawal" }).click();
    await page
      .getByText("Withdrawal finalization confirmed.", { exact: false })
      .waitFor({ timeout: 120000 });
    const link = page.getByRole("link", {
      name: "View transaction on BscScan",
      exact: false,
    });
    if ((await link.getAttribute("href"))?.split("/").pop() !== final)
      throw Error(
        "The confirmed withdrawal did not display its actual finalization transaction.",
      );
    if (txs.length || (await ordinary()) !== before)
      throw Error("Read-only replay unexpectedly changed the balance.");
    console.log(
      "Previously finalized withdrawal recognized, correct transaction displayed, no new transfer.",
    );
  } else {
    await page
      .getByRole("button", { name: "Reveal balance", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Hide balance", exact: true })
      .waitFor({ timeout: 120000 });
    const confidentialBefore = await page
      .locator(".balance-card .claim-number")
      .innerText();
    const withdraw = page.getByRole("button", { name: "Withdraw mock USDC" });
    await page.getByLabel("Amount to withdraw").fill("0.05");
    if (await withdraw.isEnabled())
      throw Error("Privacy disclosure must be accepted.");
    await page
      .getByLabel("I understand the withdrawn amount will be public.")
      .check();
    await withdraw.click();
    await page
      .getByText("If the withdrawal was already requested", { exact: false })
      .waitFor({ timeout: 180000 });
    if (!interrupted || txs.length !== 1)
      throw Error("Expected one mined request and interrupted finalization.");
    const original = txs[0];
    await page.reload();
    await connectTestWallet(page, account.address);
    await page
      .getByLabel("I understand the withdrawn amount will be public.")
      .check();
    const hashInput = page.getByLabel("Original unwrap transaction hash");
    await hashInput.waitFor({ timeout: 20000 });
    if ((await hashInput.inputValue()) !== original)
      throw Error("Pending withdrawal did not survive reload.");
    allowFinalization = true;
    await page.getByRole("button", { name: "Resume withdrawal" }).click();
    await page
      .getByText("Withdrawal finalization confirmed.", { exact: false })
      .waitFor({ timeout: 180000 });
    await page
      .getByRole("button", { name: "Reveal balance", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Hide balance", exact: true })
      .waitFor({ timeout: 120000 });
    const confidentialAfter = await page
      .locator(".balance-card .claim-number")
      .innerText();
    const after = await ordinary();
    if (after - before !== amount)
      throw Error("Unexpected ordinary mock token balance change.");
    const requested = await client.getTransactionReceipt({ hash: original });
    const requestedEvent = parseEventLogs({
      abi: [
        parseAbiItem(
          "event UnwrapRequested(address indexed receiver, bytes32 indexed unwrapRequestId, bytes32 encryptedAmount)",
        ),
      ],
      logs: requested.logs.filter(
        (log) => log.address.toLowerCase() === target.toLowerCase(),
      ),
    })[0];
    if (!requestedEvent) throw Error("Missing original unwrap event.");
    const logClient = createPublicClient({
      chain: bscTestnet,
      transport: http("https://bsc-testnet-rpc.publicnode.com"),
    });
    const finalEvents = await logClient.getLogs({
      address: target,
      event: parseAbiItem(
        "event UnwrapFinalized(address indexed receiver, bytes32 indexed unwrapRequestId, bytes32 encryptedAmount, uint64 cleartextAmount)",
      ),
      args: {
        receiver: account.address,
        unwrapRequestId: requestedEvent.args.unwrapRequestId,
      },
      fromBlock: requested.blockNumber,
      toBlock: await logClient.getBlockNumber(),
    });
    if (
      finalEvents.length !== 1 ||
      finalEvents[0].args.cleartextAmount !== amount
    )
      throw Error("No unique matching finalization proof.");
    const finalHash = finalEvents[0].transactionHash;
    const hashes = [original, finalHash];
    const receipts = await Promise.all(
      hashes.map(async (hash) => {
        const r = await client.waitForTransactionReceipt({
          hash,
          confirmations: 1,
        });
        if (r.status !== "success")
          throw Error("Mock withdrawal transaction reverted.");
        return {
          hash,
          block: Number(r.blockNumber),
          status: r.status,
          gas: String(r.gasUsed),
        };
      }),
    );
    await writeFile(
      evidence,
      JSON.stringify(
        {
          chainId: 97,
          origin,
          token: target,
          recipient: account.address,
          syntheticWithdrawalAmount: "0.05 mock USDC",
          ordinaryBalanceIncrease: String(after - before),
          confidentialBefore,
          confidentialAfter,
          disclosureRequired: true,
          finalizationInterrupted: true,
          pendingHashRestoredAfterReload: true,
          transactions: receipts,
          walletSubmittedHashes: txs,
          finalizationSubmittedByAnotherAccount: !txs.includes(finalHash),
          requestId: requestedEvent.args.unwrapRequestId,
          independentBalanceVerified: true,
        },
        null,
        2,
      ) + "\n",
      { flag: "wx" },
    );
    console.log("Recipient withdrawal completed and independently verified.");
  }
} finally {
  await browser.close();
}
