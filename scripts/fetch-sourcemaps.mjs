#!/usr/bin/env node
/**
 * Consumer side of "source maps published separately".
 *
 * For each installed package listed below, reads its version from
 * node_modules, finds every `//# sourceMappingURL=<relative>.map` comment in
 * its dist, and downloads the matching file from
 *
 *   ${SOURCEMAP_BASE_URL}/<package name>/<version>/<path within dist>.map
 *
 * into node_modules/<package>/dist, i.e. exactly where the comment says it is.
 * After that, rsbuild's `output.sourceMap.extract` (see rsbuild.shared.ts)
 * folds them into the app / Storybook source maps.
 *
 * SOURCEMAP_BASE_URL comes from the environment or, failing that, from
 * "config.sourcemapBaseUrl" in the root package.json. Missing maps are
 * reported, never fatal: a build without them still works.
 *
 * Usage:  SOURCEMAP_BASE_URL=https://artifacts.example.internal/sourcemaps \
 *           node scripts/fetch-sourcemaps.mjs
 */
import fs from "node:fs";
import path from "node:path";

const PACKAGES = ["@demo/common"];

const root = path.resolve(import.meta.dirname, "..");
const rootPkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const base = (process.env.SOURCEMAP_BASE_URL ?? rootPkg.config?.sourcemapBaseUrl ?? "").replace(/\/$/, "");
if (!base || base.includes("example.internal")) {
  console.error(
    "SOURCEMAP_BASE_URL is not set (or still the placeholder); nothing to fetch.",
  );
  process.exit(0);
}

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );

for (const name of PACKAGES) {
  const pkgDir = path.join(root, "node_modules", name);
  if (!fs.existsSync(pkgDir)) continue;
  if (fs.lstatSync(pkgDir).isSymbolicLink()) {
    console.log(`${name}: linked to a local folder, which has its own maps; skipping`);
    continue;
  }
  const { version } = JSON.parse(fs.readFileSync(path.join(pkgDir, "package.json"), "utf8"));
  const dist = path.join(pkgDir, "dist");
  let fetched = 0;
  let missing = 0;
  for (const file of walk(dist).filter((f) => /\.(js|css)$/.test(f))) {
    const source = fs.readFileSync(file, "utf8");
    const match = /[#@] sourceMappingURL=([^\s*]+\.map)/.exec(source.slice(-500));
    if (!match || /^(https?:|data:)/.test(match[1])) continue;
    const mapPath = path.join(path.dirname(file), match[1]);
    if (fs.existsSync(mapPath)) continue;
    const rel = path.relative(dist, mapPath).split(path.sep).join("/");
    const url = `${base}/${name}/${version}/${rel}`;
    const res = await fetch(url).catch((e) => ({ ok: false, status: e.message }));
    if (res.ok) {
      fs.writeFileSync(mapPath, Buffer.from(await res.arrayBuffer()));
      fetched++;
    } else {
      console.warn(`  ${url}: ${res.status}`);
      missing++;
    }
  }
  console.log(`${name}@${version}: fetched ${fetched} source maps${missing ? `, ${missing} missing` : ""}`);
}
