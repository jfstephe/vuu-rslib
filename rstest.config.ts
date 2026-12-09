import path from "node:path";
import { pluginReact } from "@rsbuild/plugin-react";
import { defineConfig } from "@rstest/core";
import { coverageExclude, coverageInclude, dedupe } from "./rsbuild.shared.ts";

export default defineConfig({
  plugins: [pluginReact()],
  testEnvironment: "happy-dom",
  include: [
    "common/src/**/*.test.{ts,tsx}",
    "packages/*/src/**/*.test.{ts,tsx}",
  ],
  setupFiles: ["./rstest.setup.ts"],
  resolve: {
    dedupe,
    // unit tests cover the source, whichever way @demo/common is installed:
    // @demo/common/browser -> common/src/browser/index.ts, and so on
    alias: {
      "@demo/common": path.join(import.meta.dirname, "common/src"),
    },
  },
  coverage: {
    // enabled with `rstest --coverage` (npm run test:coverage)
    provider: "istanbul",
    include: coverageInclude,
    exclude: coverageExclude,
    reporters: [
      "text",
      "html",
      "lcov",
      // coverage-final.json, merged with the Playwright run by
      // scripts/coverage-report.mjs
      "json",
    ],
    reportsDirectory: "./coverage/unit",
  },
});
