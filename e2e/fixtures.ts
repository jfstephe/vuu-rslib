import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { test as base, expect } from "@playwright/test";

/** Where each test's raw Istanbul data goes; read by scripts/coverage-report.mjs. */
export const RAW_E2E_COVERAGE_DIR = path.resolve("coverage/.e2e-raw");

/**
 * Same `test` as Playwright's, plus an automatic fixture that, when the apps
 * were built with COVERAGE=true, saves `window.__coverage__` after every test.
 */
export const test = base.extend<{ collectCoverage: void }>({
  collectCoverage: [
    async ({ page }, use) => {
      await use();
      if (process.env.COVERAGE !== "true") return;
      const coverage = await page
        .evaluate(() => (window as { __coverage__?: unknown }).__coverage__)
        .catch(() => undefined);
      if (!coverage) {
        throw new Error(
          "COVERAGE=true but the page has no window.__coverage__: was the app " +
            "served by an older, uninstrumented dev server?",
        );
      }
      await fs.mkdir(RAW_E2E_COVERAGE_DIR, { recursive: true });
      await fs.writeFile(
        path.join(RAW_E2E_COVERAGE_DIR, `${randomUUID()}.json`),
        JSON.stringify(coverage),
      );
    },
    { auto: true },
  ],
});

export { expect };
