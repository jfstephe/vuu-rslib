#!/usr/bin/env node
/**
 * Switch how the apps (and Storybook) consume @demo/common.
 *
 *   node scripts/common-mode.mjs link
 *       "Developing common" mode. Installs the common/ folder itself
 *       (file:../../common -> a symlink). Run `npm run dev:common` alongside
 *       Storybook / an app so the rslib watch build feeds them.
 *
 *   node scripts/common-mode.mjs packed
 *       "Developing the apps" mode. `npm pack`s common (prepack builds it)
 *       into .local-registry/ and installs that tarball: a real copy in
 *       node_modules, exactly the files a registry install would give you.
 *
 *   node scripts/common-mode.mjs packed-split
 *       As "packed", but the package is published without source maps; they
 *       are staged in .local-registry/sourcemaps/ for separate upload and
 *       fetched back with `npm run sourcemaps:fetch`.
 *
 *   node scripts/common-mode.mjs registry [version]
 *       What "packed" stands in for once a private registry exists:
 *       installs @demo/common@<version> (default ^0.1.0) using .npmrc.
 */
import { execSync } from "node:child_process";
import { lstatSync, rmSync, unlinkSync } from "node:fs";
import path from "node:path";

const workspaces = ["packages/app-orders", "packages/app-instruments"];
// Both apps get the *same* spec, so npm hoists a single copy (or link) to the
// root node_modules/@demo/common, which is also what Storybook's root-level
// .storybook/preview.tsx resolves. Do not also add it to the root
// package.json: npm writes a different relative spec there
// (file:.local-registry/... vs file:../../.local-registry/...) and arborist
// then loops forever replacing one with the other.
const wsArgs = workspaces.map((w) => `-w ${w}`).join(" ");
const run = (cmd) => {
  console.log(`> ${cmd}`);
  return execSync(cmd, { stdio: ["inherit", "pipe", "inherit"] }).toString();
};

const [mode = "link", version = "^0.1.0"] = process.argv.slice(2);

// drop whatever is installed now (a symlink or a copy, hoisted or nested), so
// npm cannot keep a stale one around when switching modes
for (const dir of ["node_modules", ...workspaces.map((w) => `${w}/node_modules`)]) {
  const target = `${dir}/@demo/common`;
  let stat;
  try {
    stat = lstatSync(target);
  } catch {
    continue; // not installed here
  }
  // a link (symlink / Windows junction) is removed itself, never followed
  if (stat.isSymbolicLink()) unlinkSync(target);
  else rmSync(target, { recursive: true });
}

switch (mode) {
  case "link":
    run(`npm install @demo/common@file:common ${wsArgs}`);
    break;
  case "packed":
  case "packed-split": {
    const flag = mode === "packed-split" ? " --split-sourcemaps" : "";
    // last stdout line of pack.mjs is the tarball path
    const tarball = run(`node common/scripts/pack.mjs${flag}`).trim().split("\n").pop();
    const rel = path.relative(process.cwd(), tarball).split(path.sep).join("/");
    run(`npm install @demo/common@file:${rel} ${wsArgs}`);
    if (mode === "packed-split") {
      console.log("maps are NOT in the package; run `npm run sourcemaps:fetch` to download them");
    }
    break;
  }
  case "registry":
    run(`npm install @demo/common@${version} ${wsArgs}`);
    break;
  default:
    console.error(`unknown mode '${mode}', expected link | packed | packed-split | registry`);
    process.exit(1);
}
console.log(run("npm ls @demo/common"));
console.log(`@demo/common is now installed in '${mode}' mode`);
