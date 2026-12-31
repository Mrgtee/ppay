import { test, expect } from "@playwright/test";

const routes = [
  "/",
  "/send",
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
