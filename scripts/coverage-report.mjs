#!/usr/bin/env node
/**
 * Istanbul reports for the Playwright run, plus a merged unit + e2e report.
 *
 *   coverage/e2e/      from coverage/.e2e-raw/*.json (written by e2e/fixtures.ts)
 *   coverage/merged/   the above + coverage/unit/coverage-final.json (rstest)
 *
 * Run automatically by Playwright's globalTeardown when COVERAGE=true, or by
 * hand: `node scripts/coverage-report.mjs`.
 *
 * Keep this a plain Node script. If it (or anything that imports
 * istanbul-reports) gets bundled by rspack/rslib/rstest, every reporter fails
 * with "Cannot find module '<name>'"; see createReport() below and README.md.
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import libCoverage from "istanbul-lib-coverage";
import libReport from "istanbul-lib-report";
import reports from "istanbul-reports";

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, "..");
const rawDir = path.join(root, "coverage/.e2e-raw");
const unitJson = path.join(root, "coverage/unit/coverage-final.json");
const REPORTERS = ["html", "lcov", "json-summary", "text-summary"];

/**
 * Keep only our own source. The SWC instrumenter also counts modules that are
 * not files, e.g. the rsbuild dev server's HMR client, a virtual
 * `data:text/javascript,...` module, whose "path" makes the html/lcov writers
 * fail with EINVAL on Windows.
 */
const SOURCE = /^(common[\\/]src|packages[\\/][^\\/]+[\\/]src)[\\/]/;
const isOwnSource = (file) =>
  path.isAbsolute(file) && SOURCE.test(path.relative(root, file));

/**
 * One key per file. On Windows rstest reports `c:\...` (sometimes `c:/...`)
 * while the browser build reports `C:\...`; istanbul treats those as different
 * files, so merged totals double-count. Normalise separators and the drive
 * letter case.
 */
const normalisePath = (file) => {
  const p = path.normalize(file);
  return /^[a-z]:/.test(p) ? p[0].toUpperCase() + p.slice(1) : p;
};

const ownSourceOnly = (data) =>
  Object.fromEntries(
    Object.entries(data)
      .filter(([file]) => isOwnSource(file))
      .map(([file, fileCoverage]) => {
        const key = normalisePath(file);
        return [key, { ...fileCoverage, path: key }];
      }),
  );

/**
 * istanbul-reports' create() tries require(`./lib/${name}`) and, on ANY
 * MODULE_NOT_FOUND, retries require(name). So when the html reporter's own
 * dependency (html-escaper, istanbul-lib-report) is missing, or __dirname is
 * wrong because istanbul-reports was bundled, the error you get is the
 * misleading "Cannot find module 'html'". Load the built-in reporter directly
 * on failure so the real cause is reported.
 */
function createReport(name, options) {
  try {
    return reports.create(name, options);
  } catch (error) {
    if (error?.code !== "MODULE_NOT_FOUND") throw error;
    let builtin;
    try {
      builtin = require.resolve(`istanbul-reports/lib/${name}`);
    } catch {
      throw new Error(
        `"${name}" is not a built-in istanbul reporter and no package of that ` +
          "name is installed. Built-ins: clover, cobertura, html, html-spa, " +
          "json, json-summary, lcov, lcovonly, none, teamcity, text, " +
          "text-lcov, text-summary.",
        { cause: error },
      );
    }
    try {
      require(builtin);
    } catch (real) {
      throw new Error(
        `istanbul reporter "${name}" exists (${builtin}) but failed to load: ` +
          `${real.message.split("\n")[0]}. Reinstall, or check that ` +
          "html-escaper / istanbul-lib-report resolve from istanbul-reports.",
        { cause: real },
      );
    }
    throw new Error(
      `istanbul reporter "${name}" loads directly but not via ` +
        "istanbul-reports.create(): istanbul-reports has probably been " +
        "bundled (its __dirname no longer points at node_modules). Run this " +
        "code unbundled, or mark istanbul-reports as external.",
      { cause: error },
    );
  }
}

function writeReports(coverageMap, dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  const context = libReport.createContext({ dir, coverageMap });
  for (const name of REPORTERS) createReport(name).execute(context);
}

function readE2e() {
  const map = libCoverage.createCoverageMap({});
  if (!fs.existsSync(rawDir)) return map;
  for (const file of fs.readdirSync(rawDir).filter((f) => f.endsWith(".json"))) {
    map.merge(
      ownSourceOnly(JSON.parse(fs.readFileSync(path.join(rawDir, file), "utf8"))),
    );
  }
  return map;
}

const e2e = readE2e();
if (e2e.files().length === 0) {
  console.log("no e2e coverage found in coverage/.e2e-raw (run with COVERAGE=true)");
} else {
  console.log("\ne2e (Playwright) coverage -> coverage/e2e/index.html");
  writeReports(e2e, path.join(root, "coverage/e2e"));
}

const merged = libCoverage.createCoverageMap({});
merged.merge(e2e);
if (fs.existsSync(unitJson)) {
  merged.merge(ownSourceOnly(JSON.parse(fs.readFileSync(unitJson, "utf8"))));
} else {
  console.log("no unit coverage (run `npm run test:coverage` first to include it)");
}
if (merged.files().length > 0) {
  console.log("\nunit + e2e coverage -> coverage/merged/index.html");
  writeReports(merged, path.join(root, "coverage/merged"));
}
