import { expect, test } from "./fixtures";

test("filters instruments by currency", async ({ page }) => {
  await page.goto("/");
  const rows = page.locator(".vuuTableRow[aria-rowindex]");
  await expect(rows.first()).toBeVisible();

  await page.getByTestId("open-filters").click();
  const panel = page.locator(".vuuContextPanel-expanded");
  const currency = panel.locator("input").nth(2);
  await currency.fill("GBP");
  await currency.press("Enter");

  await expect(
    page.getByRole("heading", { name: "Instruments (1 filter)" }),
  ).toBeVisible();
  // the header updates first; wait for the table to re-render
  await expect(rows.first()).toContainText("GBP");
  for (const text of await rows.allInnerTexts()) expect(text).toContain("GBP");
});
