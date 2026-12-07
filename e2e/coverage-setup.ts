import fs from "node:fs";
import { RAW_E2E_COVERAGE_DIR } from "./fixtures";

/** Start every COVERAGE=true run from an empty raw-coverage folder. */
export default function coverageSetup() {
  if (process.env.COVERAGE !== "true") return;
  fs.rmSync(RAW_E2E_COVERAGE_DIR, { recursive: true, force: true });
}
