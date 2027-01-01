import { test, expect } from "@playwright/test";
import { docs, docHref } from "../lib/docs-content";

test("every documentation page has a unique slug, valid internal links and working headings", async ({
  page,
}) => {
  const bySlug = new Map(docs.map((doc) => [docHref(doc.slug), doc]));
  expect(bySlug.size).toEqual(docs.length);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const doc of docs) {
    const response = await page.goto(docHref(doc.slug));
    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: doc.title, level: 1, exact: true }),
    ).toBeVisible();
    await expect(
      page.locator(".docs-chapters a[aria-current=page]"),
    ).toHaveText(doc.title);
    expect(response?.headers()["content-security-policy"]).toContain(
      "script-src",
    );
    const ids = new Set(doc.sections.map((section) => section.id));
    expect(ids.size).toEqual(doc.sections.length);
    for (const section of doc.sections) {
      await expect(page.locator("#" + section.id)).toBeAttached();
      for (const block of section.blocks) {
        if (block.kind !== "links") continue;
        for (const link of block.links) {
          if (!link.href.startsWith("/docs")) continue;
          const [path, fragment] = link.href.split("#");
          const target = bySlug.get(path);
          expect(target, link.href).toBeDefined();
          if (fragment)
            expect(
              target?.sections.some((s) => s.id === fragment),
              link.href,
            ).toBe(true);
        }
      }
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
  expect((await page.goto("/docs/invalid-chapter"))?.status()).toBe(404);
});

test("documentation search finds a relevant section and opens it", async ({
  page,
}) => {
  await page.goto("/docs");
  await page
    .getByRole("searchbox", { name: "Search documentation" })
    .fill("unresolved outcome");
  await expect(page.locator(".docs-search-results")).toBeVisible();
  const link = page
    .locator(".docs-search-results a")
    .filter({ hasText: "Protocol constraints" });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/docs\/protocol#limits$/);
  await expect(page.locator("#limits")).toBeInViewport();
});

for (const width of [320, 360, 768, 1440]) {
  test("documentation readable and navigable at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/docs");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    const menu = page.getByRole("button", { name: "Documentation menu" });
    if (width <= 760) await menu.click();
    const chapter = page
      .getByRole("navigation", { name: "Documentation chapters" })
      .getByRole("link", { name: "Collect funds", exact: true });
    await chapter.click();
    await expect(
      page.getByRole("heading", { name: "Collect funds", level: 1 }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    if (width <= 1100) await page.locator(".docs-mobile-toc summary").click();
    const toc =
      width <= 1100
        ? page.locator(".docs-mobile-toc")
        : page.locator(".docs-toc");
    await toc
      .getByRole("link", { name: "Resolve, withdraw or refund" })
      .click();
    await expect(page).toHaveURL(/#resolve$/);
    await expect(page.locator("#resolve")).toBeInViewport();
    await page
      .getByRole("navigation", { name: "Previous and next document" })
      .getByRole("link", { name: /Next → Wallet and test tokens/ })
      .click();
    await expect(page).toHaveURL(/\/docs\/wallet$/);
  });
}

test("Docs is reachable from landing, and retains the app link", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("header")
    .getByRole("link", { name: "Docs", exact: true })
    .click();
  await expect(page).toHaveURL(/\/docs$/);
  await page.locator("header").getByRole("link", { name: "Open app" }).click();
  await expect(page).toHaveURL(/\/send$/);
  await page
    .getByRole("navigation", { name: "Project links" })
    .getByRole("link", { name: "Documentation" })
    .click();
  await expect(page).toHaveURL(/\/docs$/);
});
