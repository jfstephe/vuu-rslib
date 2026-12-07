#!/usr/bin/env node
/**
 * Diagnose "Cannot find module 'html'" (or '<any reporter>') from
 * istanbul-reports. Safe to run anywhere, changes nothing; meant to be added
 * as a CI step (e.g. Bamboo) right before the coverage step, with the same
 * working directory, user and environment.
 *
 *   node scripts/diagnose-istanbul.cjs [extra/package/dir ...]
 *
 * Extra arguments are directories that require istanbul-reports themselves
 * (e.g. a tools package, or node_modules/nyc), checked in addition to the
 * defaults. Exit code 1 if any reporter fails to load.
 *
 * Written as CommonJS on purpose: it must resolve modules exactly the way
 * istanbul-reports' own require() does.
 */
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

const REPORTERS = [
  "clover", "cobertura", "html", "html-spa", "json", "json-summary",
  "lcov", "lcovonly", "none", "teamcity", "text", "text-lcov", "text-summary",
];
const cwd = process.cwd();
let failures = 0;

const heading = (text) => console.log(`\n=== ${text}`);
const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return undefined;
  }
};
const firstLine = (error) => String(error?.message ?? error).split("\n")[0];

heading("environment");
console.log({
  node: process.version,
  platform: `${process.platform} ${process.arch}`,
  cwd,
  user: process.env.USER ?? process.env.USERNAME,
  NODE_ENV: process.env.NODE_ENV,
  NODE_OPTIONS: process.env.NODE_OPTIONS,
  NODE_PATH: process.env.NODE_PATH,
  npm_config_omit: process.env.npm_config_omit,
  npm_config_production: process.env.npm_config_production,
  npm_config_install_strategy: process.env.npm_config_install_strategy,
});
if (process.env.NODE_OPTIONS) {
  console.log(
    "!! NODE_OPTIONS is set: a --require/--import hook (APM agent, " +
      "coverage tool, ts loader) can change how modules load",
  );
}

// Every place istanbul-reports may be required from.
const anchors = [
  cwd,
  path.join(cwd, "node_modules/@rstest/coverage-istanbul"),
  path.join(cwd, "node_modules/nyc"),
  path.join(cwd, "node_modules/@vitest/coverage-istanbul"),
  ...process.argv.slice(2).map((p) => path.resolve(p)),
].filter((dir) => fs.existsSync(dir));

const copies = new Map(); // real istanbul-reports dir -> [anchors]
heading("which istanbul-reports each consumer gets");
for (const anchor of anchors) {
  const req = createRequire(path.join(anchor, "noop.js"));
  try {
    const pkgJson = req.resolve("istanbul-reports/package.json");
    const dir = fs.realpathSync(path.dirname(pkgJson));
    console.log(`${path.relative(cwd, anchor) || "."} -> ${dir} (v${readJson(pkgJson)?.version})`);
    copies.set(dir, [...(copies.get(dir) ?? []), anchor]);
  } catch (error) {
    console.log(`${path.relative(cwd, anchor) || "."} -> NOT RESOLVABLE: ${firstLine(error)}`);
  }
}
if (copies.size > 1) console.log("!! more than one copy of istanbul-reports is in use");

for (const dir of copies.keys()) {
  const req = createRequire(path.join(dir, "index.js"));

  heading(`dependencies of ${dir}`);
  for (const dep of ["html-escaper", "istanbul-lib-report"]) {
    try {
      const main = req.resolve(dep);
      const pkgDir = main.slice(0, main.lastIndexOf(`node_modules${path.sep}${dep.replace("/", path.sep)}`) + `node_modules/${dep}`.length);
      const pkg = readJson(path.join(pkgDir, "package.json"));
      console.log(`${dep}: v${pkg?.version} main=${main}`);
    } catch (error) {
      failures++;
      console.log(`!! ${dep}: ${firstLine(error)}`);
    }
  }

  heading(`files of the html reporter in ${dir}`);
  for (const file of ["lib/html/index.js", "lib/html/annotator.js", "lib/html/insertion-text.js", "lib/html/assets/base.css"]) {
    const full = path.join(dir, file);
    let state = "ok";
    try {
      fs.accessSync(full, fs.constants.R_OK);
    } catch (error) {
      state = `!! ${error.code}`;
      failures++;
    }
    console.log(`${file}: ${state}`);
  }

  heading(`reporters via ${dir}`);
  const reports = req("istanbul-reports");
  for (const name of REPORTERS) {
    try {
      reports.create(name);
      console.log(`${name}: ok`);
    } catch (error) {
      failures++;
      // istanbul-reports hides the real error, so load the built-in directly
      let real;
      try {
        req(path.join(dir, "lib", name));
        real = "loads directly, so the failure is in how create() was reached";
      } catch (direct) {
        real = `${firstLine(direct)}${direct.requireStack ? `\n      require stack: ${direct.requireStack.join(" <- ")}` : ""}`;
      }
      console.log(`!! ${name}: ${firstLine(error)}\n      real cause: ${real}`);
    }
  }
}

heading("result");
if (failures) {
  console.log(
    `${failures} problem(s) found above. If every reporter loads here but ` +
      "the coverage step still fails, the failing code path is not using " +
      "these copies: it is bundled (look for an rspack/webpack \"Dynamic " +
      "module path\" warning), runs from another directory, or under " +
      "another Node/NODE_OPTIONS.",
  );
  process.exitCode = 1;
} else {
  console.log(
    "all istanbul reporters load. If the coverage step still fails, it is " +
      "not running through these copies: check that step's working " +
      "directory, Node version, NODE_OPTIONS, and whether istanbul-reports " +
      "is bundled into it.",
  );
}
