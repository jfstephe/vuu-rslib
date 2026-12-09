#!/usr/bin/env node
/**
 * Public API gate for @demo/common. Runs after `rslib build` (it reads dist/).
 *
 *   node api/apiCheck.mjs            local: update api/definition/*.api.md, warn
 *   node api/apiCheck.mjs --strict   CI: fail on anything below
 *
 * Strict mode is also used automatically when CI or bamboo_buildKey is set.
 *
 * Every entry point in package.json "exports" (./shared, ./browser) must have
 * an api/<name>.api-extractor.json, which records its API in
 * api/definition/<name>.api.md. Then:
 *
 * 1. API Extractor compares each entry point's API in dist/<name>/*.d.ts with
 *    its committed definition. Strict mode fails if they differ: an API
 *    change must be committed with its definition, so it shows up in review.
 * 2. The definitions are compared with those at the baseline commit, and
 *    every change is classified:
 *      breaking  an entry point or export removed, a type changed, a
 *                required member added, ...
 *      additive  a new entry point or export, a new optional member, ...
 *    package.json's version must be bumped at least that far relative to the
 *    baseline's version (semver; while the major version is 0, breaking needs
 *    a minor bump and additive a patch bump, matching how ^0.x ranges work).
 *    All entry points share the package version, so the biggest change wins.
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

const apiDir = import.meta.dirname;
const packageDir = path.resolve(apiDir, "..");
const definitionDir = "api/definition"; // relative to packageDir
const strict =
  process.argv.includes("--strict") ||
  Boolean(process.env.CI || process.env.bamboo_buildKey);
const baseRef = process.env.API_BASE_REF || "origin/main";

const RANK = { none: 0, patch: 1, minor: 2, major: 3 };
const problems = [];
const fail = (message) => problems.push(message);
const fatal = (message) => {
  console.error(`\nAPI check FAILED: ${message}`);
  process.exit(1);
};

// ----------------------------------------------------------- 1. entry points

const packageJson = JSON.parse(fs.readFileSync(path.join(packageDir, "package.json"), "utf8"));
const exported = Object.keys(packageJson.exports ?? {})
  .filter((subpath) => subpath !== "./package.json")
  .map((subpath) => subpath.replace(/^\.\//, ""));
const configured = fs
  .readdirSync(apiDir)
  .filter((file) => file.endsWith(".api-extractor.json") && !file.startsWith("api-extractor."))
  .map((file) => file.replace(/\.api-extractor\.json$/, ""));

// An entry point without a config would be published unchecked.
const unchecked = exported.filter((name) => !configured.includes(name));
const stale = configured.filter((name) => !exported.includes(name));
if (unchecked.length || stale.length) {
  fatal(
    [
      ...unchecked.map((name) => `"./${name}" is exported but has no api/${name}.api-extractor.json`),
      ...stale.map((name) => `api/${name}.api-extractor.json has no "./${name}" in package.json exports`),
    ].join("; "),
  );
}

// --------------------------------------------------------------- 2. extract

/** name -> the report to compare with the baseline */
const currentReports = new Map();
for (const name of exported) {
  console.log(`\n=== API Extractor: @demo/common/${name}`);
  const config = ExtractorConfig.loadFileAndPrepare(path.join(apiDir, `${name}.api-extractor.json`));
  const result = Extractor.invoke(config, { localBuild: !strict, showVerboseMessages: false });
  const reportRelPath = path.relative(packageDir, config.reportFilePath).replaceAll("\\", "/");

  if (!result.succeeded && !result.apiReportChanged) {
    // e.g. a missing release tag: always fatal, also in local builds
    fatal(`API Extractor reported ${result.errorCount} error(s) for "./${name}", see above.`);
  }
  if (!result.succeeded) {
    fail(
      `the API of "./${name}" differs from ${reportRelPath}. Run \`npm run build\` ` +
        `in common/ (or \`npm run api:update\`), review the change and commit ` +
        `${reportRelPath} together with a version bump.`,
    );
  }
  // In strict mode with a changed API, the new report is in the temp folder:
  // still check it, so the output says which version bump is needed.
  const file =
    strict && result.apiReportChanged ? config.reportTempFilePath : config.reportFilePath;
  currentReports.set(name, fs.readFileSync(file, "utf8"));
}

// -------------------------------------------------------------- 3. baseline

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
  let names;
  try {
    names = git("ls-tree", "--full-tree", "--name-only", `${base}:${prefix}${definitionDir}`)
      .split("\n")
      .filter((file) => file.endsWith(".api.md"))
      .map((file) => file.replace(/\.api\.md$/, ""));
  } catch {
    names = [];
  }
  const version = show("package.json");
  if (names.length === 0 || version === undefined) {
    return { skip: `no ${definitionDir} at ${base.slice(0, 9)} yet (first API definitions)` };
  }
  return {
    base,
    version: JSON.parse(version).version,
    reports: new Map(names.map((name) => [name, show(`${definitionDir}/${name}.api.md`)])),
  };
}

// ------------------------------------------------------ 4. compare reports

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

/** All changes between two sets of definitions, keyed by entry point name. */
function compareEntryPoints(baseReports, reports) {
  const changes = [];
  for (const entry of new Set([...baseReports.keys(), ...reports.keys()])) {
    const label = `./${entry}`;
    if (!reports.has(entry)) {
      changes.push({ kind: "breaking", reason: `${label}: entry point removed` });
      continue;
    }
    if (!baseReports.has(entry)) {
      changes.push({ kind: "additive", reason: `${label}: entry point added` });
      continue;
    }
    const before = parseReport(baseReports.get(entry));
    const after = parseReport(reports.get(entry));
    for (const name of new Set([...before.keys(), ...after.keys()])) {
      const [kind, reason] = classify(name, before.get(name), after.get(name));
      if (kind !== "none") changes.push({ kind, reason: `${label} ${reason}` });
    }
  }
  return changes;
}

// ------------------------------------------------------------- 5. versions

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
const currentVersion = packageJson.version;

console.log(`\n=== API version check (${strict ? "strict" : "local"})`);
if (baseline.error) {
  if (strict) fail(baseline.error);
  else console.warn(`skipped: ${baseline.error}`);
} else if (baseline.skip) {
  console.log(`skipped: ${baseline.skip}`);
} else {
  const changes = compareEntryPoints(baseline.reports, currentReports);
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
