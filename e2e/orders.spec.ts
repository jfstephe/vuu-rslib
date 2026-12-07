import { expect, test } from "./fixtures";

test("filters orders from the context panel", async ({ page }) => {
  await page.goto("/");
  const rows = page.locator(".vuuTableRow[aria-rowindex]");
  await expect(rows.first()).toContainText("ORD-00001");

  await page.getByTestId("open-filters").click();
  const panel = page.locator(".vuuContextPanel-expanded");
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Orders filters" })).toBeVisible();

  const ric = panel.locator("input").nth(2);
  await ric.fill("VOD.L");
  await ric.press("Enter");

  await expect(page.getByRole("heading", { name: "Orders (1 filter)" })).toBeVisible();
  await expect(rows.first()).toContainText("VOD.L");
  for (const text of await rows.allInnerTexts()) expect(text).toContain("VOD.L");

  await panel.getByRole("button", { name: /done/i }).click();
  await expect(page.locator(".vuuContextPanel-expanded")).toHaveCount(0);
});

test("clear all removes the filter", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("open-filters").click();
  const panel = page.locator(".vuuContextPanel-expanded");
  const side = panel.locator("input").nth(1);
  await side.fill("SELL");
  await side.press("Enter");
  await expect(page.getByRole("heading", { name: "Orders (1 filter)" })).toBeVisible();

  await panel.getByRole("button", { name: /clear all/i }).click();
  await expect(page.getByRole("heading", { name: "Orders", exact: true })).toBeVisible();
});
