import { execFileSync } from "node:child_process";

export default function coverageTeardown() {
  if (process.env.COVERAGE !== "true") return;
  // run as a plain Node process (not bundled), see the README on
  // "Cannot find module 'html'"
  execFileSync(process.execPath, ["scripts/coverage-report.mjs"], {
    stdio: "inherit",
  });
}
