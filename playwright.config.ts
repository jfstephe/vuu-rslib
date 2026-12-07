import { defineConfig, devices } from "@playwright/test";

const CI = !!process.env.CI;
// Locally use the installed Edge (no browser download needed); CI and anyone
// who ran `npx playwright install chromium` can set PW_CHANNEL=chromium.
const channel = process.env.PW_CHANNEL ?? (CI ? "chromium" : "msedge");
const coverage = process.env.COVERAGE === "true";

const app = (name: string, port: number) => ({
  command: `npm run dev -w packages/app-${name}`,
  url: `http://localhost:${port}`,
  // an already-running, *uninstrumented* dev server would give no coverage
  reuseExistingServer: !CI && !coverage,
  env: { COVERAGE: String(coverage) },
  timeout: 120_000,
});

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  reporter: CI ? "github" : "list",
  // writes coverage/e2e and coverage/merged after the run (COVERAGE=true only)
  globalSetup: "./e2e/coverage-setup.ts",
  globalTeardown: "./e2e/coverage-teardown.ts",
  use: {
    ...devices["Desktop Chrome"],
    channel,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "orders",
      testMatch: "orders.spec.ts",
      use: { baseURL: "http://localhost:3001" },
    },
    {
      name: "instruments",
      testMatch: "instruments.spec.ts",
      use: { baseURL: "http://localhost:3002" },
    },
  ],
  webServer: [app("orders", 3001), app("instruments", 3002)],
});
