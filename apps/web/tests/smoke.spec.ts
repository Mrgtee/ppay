import { test, expect } from "@playwright/test";

const routes = [
  "/",
  "/send",
  "/collect",
  "/collect/invalid",
  "/wallet",
  "/activity",
  "/help",
  "/claim/invalid",
];
for (const width of [360, 768, 1440]) {
  test("routes fit viewport " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const route of routes) {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, route).toBe(false);
    }
    expect(errors).toEqual([]);
  });
}
test("reviews single and multiple amounts without an active wallet", async ({
  page,
}) => {
  await page.goto("/send");
  await page.getByLabel("Amount", { exact: true }).fill("1.25");
  await page
    .getByRole("button", { name: "Review payment", exact: false })
    .click();
  await expect(
    page.getByText("1 link for 1.25 cUSDC", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Fund and verify" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Multiple payments" }).click();
  await page.getByLabel("cUSDC", { exact: true }).nth(0).fill("2.50");
  await page.getByLabel("cUSDC", { exact: true }).nth(1).fill("3.25");
  await page.getByRole("button", { name: "Review payments" }).click();
  await expect(
    page.getByText("2 links for 5.75 cUSDC", { exact: false }),
  ).toBeVisible();
});
test("validates an invalid amount and a missing private claim credential", async ({
  page,
}) => {
  await page.goto("/send");
  await page.getByLabel("Amount", { exact: true }).fill("0");
  await page
    .getByRole("button", { name: "Review payment", exact: false })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "positive amount" }),
  ).toContainText("positive amount");
  await page.goto("/claim/invalid");
  await expect(page.getByText("Invalid payment link")).toBeVisible();
});
test("imports strict CSV and fills an equal amount", async ({ page }) => {
  await page.goto("/send");
  await page.getByRole("button", { name: "Multiple payments" }).click();
  await page.getByLabel("Import CSV (label,amount)").setInputFiles({
    name: "payouts.csv",
    mimeType: "text/csv",
    buffer: Buffer.from('label,amount\n"Design, team",1.25\nResearch,2.40'),
  });
  await expect(page.getByLabel("Label 1")).toHaveValue("Design, team");
  await expect(page.getByLabel("cUSDC", { exact: true }).nth(1)).toHaveValue(
    "2.40",
  );
  await page.getByLabel("Equal amount").fill("3.50");
  await page.getByRole("button", { name: "Apply to all" }).click();
  await expect(page.getByLabel("cUSDC", { exact: true }).nth(0)).toHaveValue(
    "3.50",
  );
  await expect(page.getByLabel("cUSDC", { exact: true }).nth(1)).toHaveValue(
    "3.50",
  );
  await page.getByLabel("Import CSV (label,amount)").setInputFiles({
    name: "invalid.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("label,amount\nDesign,0\nResearch,2"),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: "invalid amount" }),
  ).toBeVisible();
  await expect(page.getByLabel("cUSDC", { exact: true }).nth(0)).toHaveValue(
    "3.50",
  );
});

test("protected link key and unlock code stay local", async ({ page }) => {
  const { makeFragment } = await import("../lib/link-crypto");
  const { generatePrivateKey } = await import("viem/accounts");
  const key = generatePrivateKey();
  const id = ("0x" + "91".repeat(32)) as `0x${string}`;
  const note = "Synthetic private test note";
  const link = await makeFragment(key, id, note, true);
  const secrets = [key, link.fragment, link.code!, note];
  let leak = false;
  page.on("request", (request) => {
    if (
      secrets.some(
        (secret) =>
          request.url().includes(secret) ||
          request.postData()?.includes(secret),
      )
    )
      leak = true;
  });
  await page.goto("/claim/" + id + "#" + link.fragment);
  await expect(page.getByLabel("Unlock code")).toBeVisible();
  expect(page.url()).not.toContain("#");
  await page.getByLabel("Unlock code").fill("A".repeat(43));
  await page.getByRole("button", { name: "Unlock payment" }).click();
  await expect(
    page.getByText("The unlock code does not match this link."),
  ).toBeVisible();
  await page.getByLabel("Unlock code").fill(link.code!);
  await page.getByRole("button", { name: "Unlock payment" }).click();
  await expect(page.getByLabel("Unlock code")).toHaveCount(0);
  expect(leak).toBe(false);
});

test("wallet picker connects the selected EIP-6963 provider", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const icon =
      "data:image/svg+xml," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#603beb"/></svg>',
      );
    const make = (address: string) => ({
      request: async ({ method }: { method: string }) => {
        if (method === "eth_accounts" || method === "eth_requestAccounts")
          return [address];
        if (method === "eth_chainId") return "0x61";
        if (method === "wallet_requestPermissions")
          return [
            {
              parentCapability: "eth_accounts",
              caveats: [{ type: "restrictReturnedAccounts", value: [address] }],
            },
          ];
        if (method === "wallet_revokePermissions") return null;
        throw Error("No signing in the wallet-selection smoke test.");
      },
      on: () => {},
      removeListener: () => {},
    });
    const preferred = make("0x1111111111111111111111111111111111111111");
    const other = make("0x2222222222222222222222222222222222222222");
    Object.defineProperty(window, "ethereum", { value: other });
    const announce = () => {
      for (const detail of [
        {
          info: {
            uuid: "c9b4e67a-efe9-4fac-bcd5-2a4f058cae81",
            name: "Preferred Test Wallet",
            rdns: "app.ppay.preferred",
            icon,
          },
          provider: preferred,
        },
        {
          info: {
            uuid: "c9b4e67a-efe9-4fac-bcd5-2a4f058cae82",
            name: "Other Test Wallet",
            rdns: "app.ppay.other",
            icon,
          },
          provider: other,
        },
      ])
        window.dispatchEvent(
          new CustomEvent("eip6963:announceProvider", {
            detail: Object.freeze(detail),
          }),
        );
    };
    window.addEventListener("eip6963:requestProvider", announce);
    announce();
  });
  await page.goto("/wallet");
  await page
    .getByRole("button", { name: "Connect wallet", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Preferred Test Wallet/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Other Test Wallet/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Preferred Test Wallet/i }).click();
  const selected = page.getByRole("button", { name: /0x1111/i });
  await expect(selected).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole("button", { name: /0x2222/i })).toHaveCount(0);
  const withdrawal = page.getByRole("button", { name: "Withdraw mock USDC" });
  await page.getByLabel("Amount to withdraw").fill("0.05");
  await expect(withdrawal).toBeDisabled();
  await page
    .getByLabel("I understand the withdrawn amount will be public.")
    .check();
  await expect(withdrawal).toBeEnabled();
  await page
    .getByLabel("I understand the withdrawn amount will be public.")
    .uncheck();
  await expect(withdrawal).toBeDisabled();
  await selected.click();
  await expect(page.getByRole("button", { name: /disconnect/i })).toBeVisible();
});

test("public landing and payment workspace have separate navigation", async ({
  page,
}) => {
  await page.goto("/");
  const header = page.locator("header");
  await expect(header.getByRole("link", { name: "Open app" })).toBeVisible();
  for (const name of ["Send", "Collect", "Activity", "Wallet"]) {
    await expect(header.getByRole("link", { name, exact: true })).toHaveCount(
      0,
    );
  }
  await header.getByRole("link", { name: "How it works" }).click();
  await expect(page.locator("#how-it-works")).toBeInViewport();
  await header.getByRole("link", { name: "Open app" }).click();
  await expect(page).toHaveURL(/\/send$/);
  await expect(
    header.getByRole("link", { name: "Send", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(header.getByRole("link", { name: "Open app" })).toHaveCount(0);
  await header.getByRole("link", { name: "Activity", exact: true }).click();
  await expect(page).toHaveURL(/\/activity$/);
  await expect(
    header.getByRole("link", { name: "Activity", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await header.getByRole("link", { name: "Ppay home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(header.getByRole("link", { name: "Open app" })).toBeVisible();
});

test("Ppay stays light regardless of saved or system appearance", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("ppay-theme", "dark"));
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.getByLabel("Appearance")).toHaveCount(0);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await page.locator("header").getByRole("link", { name: "Open app" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.getByLabel("Appearance")).toHaveCount(0);
});

test("header hides on upward scrolling, returns downward and stays at the top", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const header = page.locator("header");
  await page.evaluate(() => window.scrollTo({ top: 850, behavior: "instant" }));
  await expect(header).not.toHaveClass(/header-hidden/);
  await expect(header).toBeInViewport();
  await page.evaluate(() => window.scrollTo({ top: 550, behavior: "instant" }));
  await expect(header).toHaveClass(/header-hidden/);
  await expect(header).toHaveCSS("opacity", "0");
  await page.evaluate(() => window.scrollTo({ top: 760, behavior: "instant" }));
  await expect(header).not.toHaveClass(/header-hidden/);
  await expect(header).toHaveCSS("opacity", "1");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(header).not.toHaveClass(/header-hidden/);
  await expect(header.getByRole("link", { name: "Open app" })).toBeInViewport();
});

test("light mobile layout and reduced motion remain usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  for (const route of [
    "/",
    "/send",
    "/wallet",
    "/activity",
    "/help",
    "/claim/invalid",
  ]) {
    await page.goto(route);
    await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
      route,
    ).toBe(false);
  }
  await page.goto("/");
  await page.locator("#privacy").scrollIntoViewIfNeeded();
  await expect(
    page.getByRole("heading", { name: "Private amounts, public proof" }),
  ).toBeVisible();
  expect(
    await page
      .locator(".scene-card-top")
      .evaluate((element) => getComputedStyle(element).animationName),
  ).toBe("none");
});

test("landing headings reveal when scrolling and the light wallet picker opens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  await page.goto("/");
  const privacy = page.locator("#privacy .section-intro");
  await expect(privacy).toHaveClass(/will-reveal/);
  await privacy.scrollIntoViewIfNeeded();
  await expect(privacy).toHaveClass(/is-visible/);
  await expect(privacy.locator(".headline-line > span").first()).toHaveCSS(
    "opacity",
    "1",
  );
  await page.locator("header").getByRole("link", { name: "Open app" }).click();
  await page
    .getByRole("button", { name: "Connect wallet", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  // CI intentionally builds without a public WalletConnect project ID.
  if (await page.locator(".wallet-menu").count()) {
    await expect(
      page.getByRole("dialog", { name: "Choose a wallet" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Browser wallet/i }),
    ).toBeVisible();
  } else {
    await expect(page.getByRole("button", { name: /Rainbow/i })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^WalletConnect$/i }),
    ).toBeVisible();
  }
});

test("public proof lookup shows settlement without revealing a payment amount", async ({
  page,
}) => {
  const { encodeFunctionResult, toFunctionSelector } = await import("viem");
  const { escrowAbi } = await import("../lib/escrow-abi");
  const id =
    "0x854e27d92ff9915b5cc742a99cedcab48c4adbe13a2eb65caddf32ea7bf30ac4";
  // CI is deterministic. Set PPAY_LIVE_PROOF=1 to read the actual verified
  // payment from BSC testnet instead of the synthetic RPC response.
  if (process.env.PPAY_LIVE_PROOF !== "1") {
    const batchId = ("0x" + "11".repeat(32)) as `0x${string}`;
    const handle = ("0x" + "22".repeat(32)) as `0x${string}`;
    const sender = "0x1111111111111111111111111111111111111111";
    const receiver = "0x2222222222222222222222222222222222222222";
    const paymentSelector = toFunctionSelector("getPayment(bytes32)");
    const batchSelector = toFunctionSelector("getBatch(bytes32)");
    await page.route("https://bsc-testnet.bnbchain.org/**", async (route) => {
      const rpc = route.request().postDataJSON();
      const selector = rpc?.params?.[0]?.data?.slice(0, 10);
      if (
        rpc?.method !== "eth_call" ||
        ![paymentSelector, batchSelector].includes(selector)
      ) {
        return route.continue();
      }
      const result =
        selector === paymentSelector
          ? encodeFunctionResult({
              abi: escrowAbi,
              functionName: "getPayment",
              result: [
                batchId,
                receiver,
                receiver,
                4,
                handle,
                handle,
                handle,
                handle,
                1,
              ],
            })
          : encodeFunctionResult({
              abi: escrowAbi,
              functionName: "getBatch",
              result: [sender, 1893456000n, 1, 2, handle, handle, 1, handle],
            });
      await route.fulfill({
        json: { jsonrpc: "2.0", id: rpc.id, result },
        headers: { "access-control-allow-origin": "*" },
      });
    });
  }
  await page.goto("/help");
  await page.getByRole("link", { name: "Inspect a verified payment" }).click();
  await expect(page.getByLabel("Look up batch or payment ID")).toHaveValue(id);
  await page.getByRole("button", { name: "Look up", exact: true }).click();
  await expect(
    page.locator(".record").getByText("Claimed", { exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await expect(
    page.locator(".record").getByText("Amount hidden"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Reveal amount" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Download signed receipt" }),
  ).toHaveCount(0);
});

test("public settlement feed shows verified proof without wallet or plaintext amount", async ({
  page,
}) => {
  const paymentId =
    "0x7d43b668aab22b1d09d44ffedbccc8403935f3e4e1341eb6e8af3cda27205c9f";
  const transactionHash =
    "0x999e22891dfdda8775e99a912fd280b73afbcacdeab2a0cd4ded02944ea6394d";
  await page.route("**/api/settlements", (route) =>
    route.fulfill({
      json: {
        entries: [{ paymentId, transactionHash, block: "151634628" }],
        source: "recorded",
        latestBlock: "151700000",
        checkedAt: "2027-01-01T00:00:00.000Z",
      },
    }),
  );
  await page.goto("/");
  const feed = page.getByRole("region", { name: "Public settlement activity" });
  await expect(
    feed.getByText("Earlier verified testnet activity"),
  ).toBeVisible();
  await expect(feed.getByText("Transfer verified")).toBeVisible();
  await expect(feed.getByLabel("Confidential amount")).toBeVisible();
  await expect(
    feed.locator("a[href='/activity?payment=" + paymentId + "']"),
  ).toHaveCount(1);
  await expect(feed.getByRole("link", { name: "Explorer" })).toHaveAttribute(
    "href",
    "https://testnet.bscscan.com/tx/" + transactionHash,
  );
  await expect(page.locator(".product-frame img")).toHaveCount(2);
  await page.locator("#how-it-works").scrollIntoViewIfNeeded();
  await expect(page.locator(".flow-steps")).toHaveCSS("opacity", "1");
  await page.locator("#privacy .privacy-visual").scrollIntoViewIfNeeded();
  await expect(page.locator(".privacy-visual")).toHaveCSS("opacity", "1");
  await page.goto("/send");
  await expect(
    page.getByRole("region", { name: "Public settlement activity" }),
  ).toBeVisible();
});

test("settlement feed does not fabricate rows during a provider outage", async ({
  page,
}) => {
  await page.route("**/api/settlements", (route) =>
    route.fulfill({
      json: {
        entries: [],
        source: "unavailable",
        latestBlock: null,
        checkedAt: "2027-01-01T00:00:00.000Z",
      },
    }),
  );
  await page.goto("/");
  const feed = page.getByRole("region", { name: "Public settlement activity" });
  await expect(feed.getByText("Network temporarily unavailable")).toBeVisible();
  await expect(feed.getByText("Transfer verified")).toHaveCount(0);
  await expect(
    feed.getByRole("link", { name: "Verified contract" }),
  ).toBeVisible();
});

test("collection creation reviews a confidential target without a wallet", async ({
  page,
}) => {
  await page.goto("/collect");
  await page.getByLabel("Funding target (cUSDC)").fill("0");
  await page.getByRole("button", { name: "Review collection" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "positive amount" }),
  ).toContainText("positive amount");
  await page.getByLabel("Funding target (cUSDC)").fill("20.50");
  await page.getByLabel("Funding window").selectOption("300");
  await page.getByRole("button", { name: "Review collection" }).click();
  await expect(page.getByText("20.50 cUSDC target")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create encrypted collection" }),
  ).toBeDisabled();
  await page.getByLabel("Collection link or ID").fill("invalid");
  await page.getByRole("button", { name: "Open collection" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "full collection ID" }),
  ).toContainText("full collection ID");
});

test("public collection view reveals no individual amounts or private controls", async ({
  page,
}) => {
  const { encodeFunctionResult, toFunctionSelector } = await import("viem");
  const { collectAbi } = await import("../lib/collect-abi");
  const id =
    "0x428419e739b96356f445de5df786dd9e5d42ba84e736408e8c3b7c3a5c48b041";
  if (process.env.PPAY_LIVE_PROOF !== "1") {
    const handle = ("0x" + "22".repeat(32)) as `0x${string}`;
    const selector = toFunctionSelector("getCollection(bytes32)");
    await page.route("https://bsc-testnet.bnbchain.org/**", async (route) => {
      const rpc = route.request().postDataJSON();
      if (
        rpc?.method !== "eth_call" ||
        rpc.params?.[0]?.data?.slice(0, 10) !== selector
      )
        return route.continue();
      await route.fulfill({
        json: {
          jsonrpc: "2.0",
          id: rpc.id,
          result: encodeFunctionResult({
            abi: collectAbi,
            functionName: "getCollection",
            result: [
              "0x1111111111111111111111111111111111111111",
              1798805811n,
              7,
              handle,
              handle,
              handle,
              handle,
              1,
            ],
          }),
        },
        headers: { "access-control-allow-origin": "*" },
      });
    });
  }
  await page.goto("/collect");
  await page.getByLabel("Collection link or ID").fill(id);
  await page.getByRole("button", { name: "Open collection" }).click();
  await expect(page).toHaveURL(new RegExp(id + "$"));
  await expect(
    page.getByText("The beneficiary’s payout has been verified onchain."),
  ).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole("button", { name: "Reveal target" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Reveal with wallet" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Withdraw pool" })).toHaveCount(
    0,
  );
  await expect(
    page.locator(".collect-private").getByText("••••••", { exact: false }),
  ).toHaveCount(2);
});
