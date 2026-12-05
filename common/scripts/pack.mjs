#!/usr/bin/env node
/**
 * Pack @demo/common for publishing.
 *
 *   node scripts/pack.mjs [--out <dir>]
 *       Normal package: dist (JS, CSS, .d.ts and every .map) + src. Source
 *       maps "just work" for anyone who installs it.
 *
 *   node scripts/pack.mjs --split-sourcemaps [--out <dir>]
 *       Package WITHOUT source maps or src. The .js/.css .map files are
 *       copied to <out>/sourcemaps/@demo/common/<version>/<same path as in
 *       dist>, ready to upload to wherever SOURCEMAP_BASE_URL points (see
 *       README "Source maps"). The JS keeps its relative
 *       `//# sourceMappingURL=X.js.map` comment, so once a consumer drops the
 *       downloaded maps next to the JS (scripts/fetch-sourcemaps.mjs) both
 *       their bundler and browser devtools pick them up.
 *
 * Prints the tarball path on the last line of stdout.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const split = args.includes("--split-sourcemaps");
const outIndex = args.indexOf("--out");
const root = path.resolve(import.meta.dirname, "..");
const out = path.resolve(outIndex >= 0 ? args[outIndex + 1] : path.join(root, "..", ".local-registry"));
const sh = (cmd, cwd = root) =>
  execSync(cmd, { cwd, stdio: ["inherit", "pipe", "inherit"] }).toString();

const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
fs.mkdirSync(out, { recursive: true });
console.error(sh("npm run build"));

if (!split) {
  const [{ filename }] = JSON.parse(
    sh(`npm pack --ignore-scripts --json --pack-destination "${out}"`),
  );
  console.log(path.join(out, filename));
  process.exit(0);
}

// --split-sourcemaps: stage a copy of the package without maps / src
const staging = path.join(out, ".staging", pkg.name.replace("/", "__"));
const mapsOut = path.join(out, "sourcemaps", pkg.name, pkg.version);
fs.rmSync(staging, { recursive: true, force: true });
fs.rmSync(mapsOut, { recursive: true, force: true });

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );

let mapCount = 0;
for (const file of walk(path.join(root, "dist"))) {
  const rel = path.relative(path.join(root, "dist"), file);
  if (file.endsWith(".d.ts.map")) continue; // point at src/, which is not shipped
  const isMap = file.endsWith(".map");
  const dest = path.join(isMap ? mapsOut : path.join(staging, "dist"), rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(file, dest);
  if (isMap) mapCount++;
}
const { files, ...rest } = pkg;
fs.writeFileSync(
  path.join(staging, "package.json"),
  JSON.stringify({ ...rest, files: ["dist"] }, null, 2),
);
for (const extra of ["README.md", "LICENSE"]) {
  if (fs.existsSync(path.join(root, extra)))
    fs.copyFileSync(path.join(root, extra), path.join(staging, extra));
}
const [{ filename }] = JSON.parse(
  sh(`npm pack --ignore-scripts --json --pack-destination "${out}"`, staging),
);
fs.rmSync(path.join(out, ".staging"), { recursive: true, force: true });
console.error(`${mapCount} source maps staged for upload in ${mapsOut}`);
console.error(
  "upload them with e.g.:\n" +
    `  (cd "${path.join(out, "sourcemaps")}" && find . -name '*.map' -exec curl --fail -T {} "$SOURCEMAP_BASE_URL/{}" \;)`,
);
console.log(path.join(out, filename));
