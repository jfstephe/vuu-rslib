#!/usr/bin/env node
/**
 * Public API gate for @demo/common. Runs after `rslib build` (it reads dist/).
 *
 *   node scripts/api-check.mjs            local: update etc/common.api.md, warn
 *   node scripts/api-check.mjs --strict   CI: fail on anything below
 *
 * Strict mode is also used automatically when CI or bamboo_buildKey is set.
 *
 * 1. API Extractor compares the API in dist/*.d.ts with the committed report,
 *    etc/common.api.md. Strict mode fails if they differ: an API change must
 *    be committed with its report, so it shows up in code review.
 * 2. The report is compared with the one at the baseline commit, and the
 *    change is classified:
 *      breaking  an export removed or changed, a required member added, ...
 *      additive  a new export, a new optional interface member, ...
 *    package.json's version must be bumped at least that far relative to the
 *    baseline's version (semver; while the major version is 0, breaking needs
 *    a minor bump and additive a patch bump, matching how ^0.x ranges work).
 *
 * Baseline: the merge base of HEAD and API_BASE_REF (default origin/main). On
 * the base branch itself that is HEAD: with uncommitted changes in common/,
 * HEAD is the baseline; in a clean checkout (CI) the first parent, HEAD^, is
 * used: the state before the commit or merge being built. Set API_BASE_REF to
 * a release tag to compare with the last published version instead.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { Extractor, ExtractorConfig } from "@microsoft/api-extractor";

const packageDir = path.resolve(import.meta.dirname, "..");
const strict =
  process.argv.includes("--strict") ||
  Boolean(process.env.CI || process.env.bamboo_buildKey);
const baseRef = process.env.API_BASE_REF || "origin/main";

const RANK = { none: 0, patch: 1, minor: 2, major: 3 };
const problems = [];
const fail = (message) => problems.push(message);

// ---------------------------------------------------------------- 1. extract

const config = ExtractorConfig.loadFileAndPrepare(
  path.join(packageDir, "api-extractor.json"),
);
const result = Extractor.invoke(config, {
  localBuild: !strict,
  showVerboseMessages: false,
});
const reportRelPath = path.relative(packageDir, config.reportFilePath).replaceAll("\\", "/");

if (!result.succeeded) {
  if (result.apiReportChanged) {
    fail(
      `the public API differs from ${reportRelPath}. Run \`npm run build\` in ` +
        `common/ (or \`npm run api:update\`), review the change and commit ` +
        `${reportRelPath} together with a version bump.`,
    );
  } else {
    // e.g. a missing release tag: always fatal, also in local builds
    console.error(`\nAPI Extractor reported ${result.errorCount} error(s), see above.`);
    process.exit(1);
  }
}

// In strict mode with a changed API, the new report is in the temp folder:
// still check it, so the output says which version bump is needed.
const currentReportFile =
  strict && result.apiReportChanged ? config.reportTempFilePath : config.reportFilePath;

// ------------------------------------------------------------- 2. baseline

const git = (...args) =>
  execFileSync("git", args, { cwd: packageDir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

function findBaseline() {
  let prefix, head, base;
  try {
    prefix = git("rev-parse", "--show-prefix"); // e.g. "common/"
    head = git("rev-parse", "HEAD");
  } catch {
    return { skip: "not a git checkout" };
  }
  try {
    base = git("merge-base", "HEAD", baseRef);
  } catch {
    return {
      error:
        `cannot find the merge base of HEAD and ${baseRef}. Fetch it first ` +
        `(\`git fetch origin main\`; shallow clones need more history), or set ` +
        `API_BASE_REF to the commit or tag to compare against.`,
    };
  }
  // On the base branch itself: uncommitted work in this package is compared
  // with HEAD; a clean checkout (CI) with the commit before it.
  if (base === head && !git("status", "--porcelain", "--", ".")) {
    try {
      base = git("rev-parse", "HEAD^");
    } catch {
      return { skip: "HEAD is the first commit" };
    }
  }
  const show = (file) => {
    try {
      return git("show", `${base}:${prefix}${file}`);
    } catch {
      return undefined;
    }
  };
  const report = show(reportRelPath);
  const packageJson = show("package.json");
  if (report === undefined || packageJson === undefined) {
    return { skip: `no ${reportRelPath} at ${base.slice(0, 9)} yet (first API report)` };
  }
  return { base, report, version: JSON.parse(packageJson).version };
}

// ------------------------------------------------------- 3. compare reports

/**
 * The report's ```ts block, as one entry per exported name. Declarations
 * are separated by blank lines; `//` lines above one carry its release tag
 * (`// @public`) and API Extractor's notes, which are not part of the API.
 */
function parseReport(markdown) {
  const code = markdown.match(/```ts\r?\n([\s\S]*?)```/)?.[1] ?? "";
  const declarations = new Map();
  for (const chunk of code.split(/\r?\n\s*\r?\n/)) {
    const lines = chunk.split(/\r?\n/).filter((line) => line.trim());
    const tag = lines
      .map((line) => line.match(/^\/\/ (@public|@beta|@alpha|@internal)\b/)?.[1])
      .find(Boolean);
    const body = lines.filter((line) => !line.trim().startsWith("//"));
    if (body.length === 0 || body.every((line) => /^import\b/.test(line))) continue;
    const name =
      body[0].match(
        /^export (?:declare )?(?:default )?(?:abstract )?(?:const|let|var|function|class|interface|type|enum|namespace) (\w+)/,
      )?.[1] ?? body.join("\n");
    const previous = declarations.get(name);
    declarations.set(name, {
      tag: tag ?? previous?.tag,
      lines: [...(previous?.lines ?? []), ...body], // overloads share a name
    });
  }
  return declarations;
}

const isOptionalMember = (line) => /^\s*(readonly\s+)?["']?[\w$-]+["']?\?:/.test(line);

/** "breaking" | "additive" | "none", with a reason. */
function classify(name, before, after) {
  if (!after) return ["breaking", `${name}: removed`];
  if (!before) return ["additive", `${name}: added`];
  if (before.tag !== after.tag) {
    return before.tag === "@public"
      ? ["breaking", `${name}: release tag ${before.tag} -> ${after.tag}`]
      : ["additive", `${name}: release tag ${before.tag} -> ${after.tag}`];
  }
  const oldText = before.lines.join("\n");
  const newText = after.lines.join("\n");
  if (oldText === newText) return ["none"];

  // Interfaces: adding optional members is additive, anything else breaks.
  // Deliberately conservative; a change it can't prove safe counts as
  // breaking (e.g. a member whose type spans several lines).
  if (/^export (declare )?interface /.test(before.lines[0]) && before.lines[0] === after.lines[0]) {
    const added = after.lines.filter((line) => !before.lines.includes(line));
    const removed = before.lines.filter((line) => !after.lines.includes(line));
    if (removed.length === 0 && added.every(isOptionalMember)) {
      return ["additive", `${name}: optional member(s) added: ${added.map((l) => l.trim()).join(" ")}`];
    }
    const detail = [
      ...removed.map((line) => `-${line.trim()}`),
      ...added.map((line) => `+${line.trim()}`),
    ].join(" ");
    return ["breaking", `${name}: changed ${detail}`];
  }
  return ["breaking", `${name}: signature changed`];
}

function compareReports(oldMarkdown, newMarkdown) {
  const before = parseReport(oldMarkdown);
  const after = parseReport(newMarkdown);
  const changes = [];
  for (const name of new Set([...before.keys(), ...after.keys()])) {
    const [kind, reason] = classify(name, before.get(name), after.get(name));
    if (kind !== "none") changes.push({ kind, reason });
  }
  return changes;
}

// --------------------------------------------------------- 4. versions

const parseVersion = (version) => {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(version ?? "");
  if (!match) throw new Error(`not a semver version: ${version}`);
  return match.slice(1, 4).map(Number);
};

/** How far `to` moved from `from`: "major" | "minor" | "patch" | "none" | "down". */
function bumpLevel(from, to) {
  const a = parseVersion(from);
  const b = parseVersion(to);
  for (let i = 0; i < 3; i++) {
    if (b[i] > a[i]) return ["major", "minor", "patch"][i];
    if (b[i] < a[i]) return "down";
  }
  return "none";
}

function requiredLevel(changes, baseVersion) {
  const [major] = parseVersion(baseVersion);
  if (changes.some((c) => c.kind === "breaking")) return major === 0 ? "minor" : "major";
  if (changes.some((c) => c.kind === "additive")) return major === 0 ? "patch" : "minor";
  return "none";
}

function suggest(baseVersion, level) {
  const [major, minor, patch] = parseVersion(baseVersion);
  if (level === "major") return `${major + 1}.0.0`;
  if (level === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

// ------------------------------------------------------------------- run

const baseline = findBaseline();
const currentVersion = JSON.parse(fs.readFileSync(path.join(packageDir, "package.json"), "utf8")).version;

console.log(`\n=== API version check (${strict ? "strict" : "local"})`);
if (baseline.error) {
  if (strict) fail(baseline.error);
  else console.warn(`skipped: ${baseline.error}`);
} else if (baseline.skip) {
  console.log(`skipped: ${baseline.skip}`);
} else if (!fs.existsSync(currentReportFile)) {
  fail(`no API report at ${currentReportFile}`);
} else {
  const changes = compareReports(baseline.report, fs.readFileSync(currentReportFile, "utf8"));
  const required = requiredLevel(changes, baseline.version);
  const actual = bumpLevel(baseline.version, currentVersion);

  console.log(`baseline: ${baseline.version} at ${baseline.base.slice(0, 9)} (${baseRef})`);
  console.log(`current:  ${currentVersion} (${actual} bump)`);
  for (const change of changes) console.log(`  ${change.kind.padEnd(8)} ${change.reason}`);
  console.log(`required: ${required === "none" ? "no bump (API unchanged)" : `${required} bump`}`);

  if (actual === "down") {
    fail(`version went down: ${baseline.version} -> ${currentVersion}`);
  } else if (RANK[actual] < RANK[required]) {
    fail(
      `the API change needs a ${required} version bump, but the version went ` +
        `${baseline.version} -> ${currentVersion}. Set "version" in ` +
        `common/package.json to at least ${suggest(baseline.version, required)}.`,
    );
  }
}

if (problems.length) {
  const say = strict ? console.error : console.warn;
  say(`\n${strict ? "API check FAILED" : "API check warnings (they fail on CI)"}:`);
  for (const problem of problems) say(`  - ${problem}`);
  if (strict) process.exitCode = 1;
} else {
  console.log("\nAPI check passed");
}
