# vuu-rslib

A small repro workspace for using [`@vuu-ui`](https://github.com/finos/vuu/tree/main/vuu-ui) 4.3.3 packages with:

- a **shared component library** (`common/`, published as `@demo/common`) built with **rslib**,
  with two entry points: `@demo/common/shared` (no DOM, React or CSS: usable anywhere) and
  `@demo/common/browser` (the React components),
- two **rsbuild** React apps (`packages/app-orders`, `packages/app-instruments`) that consume it,
- **Storybook** (`storybook-react-rsbuild`) showing both the library's components and the apps,
- **Rstest** unit tests and **Playwright** end-to-end tests, with **Istanbul** coverage reports
  for each and merged.

Each app renders a vuu `Table` (mock data in an `ArrayDataSource`) inside `PageLayout`, the
page frame from `@demo/common`. A **Filters** button in the app calls vuu's `useContextPanel()`,
and `PageLayout` (which wraps everything in a vuu `ContextPanelProvider`) opens
`FilterSettingsPanel`, vuu `FilterContainer` + `ColumnFilter`s, in a side panel. Applying a
filter calls `dataSource.setFilter()`.

```
vuu-rslib/
├─ common/                     @demo/common: publishable, NOT an npm workspace
│  ├─ src/shared/              "@demo/common/shared": filter helpers (no DOM/React/CSS)
│  ├─ src/browser/             "@demo/common/browser":
│  │  ├─ page-layout/          PageLayout (ContextPanelProvider + vuu ContextPanel)
│  │  ├─ filter-settings/      FilterSettingsPanel (vuu FilterContainer)
│  │  └─ theme/                VuuThemeProvider (Salt + vuu theme CSS)
│  ├─ rslib.config.ts          bundleless ESM + .d.ts + external source maps
│  ├─ api/                     API Extractor, one config per entry point:
│  │  ├─ api-extractor.base.json       shared settings
│  │  ├─ shared.api-extractor.json     ┐ one per entry point in package.json "exports"
│  │  ├─ browser.api-extractor.json    ┘
│  │  ├─ definition/*.api.md   each entry point's public API, committed (generated)
│  │  └─ apiCheck.mjs          runs them all + "was the version bumped enough?"
│  └─ scripts/pack.mjs         npm pack, optionally with source maps split out
├─ packages/
│  ├─ app-orders/              rsbuild app, port 3001
│  └─ app-instruments/         rsbuild app, port 3002
├─ .storybook/                 stories from common/src and packages/*/src
├─ scripts/common-mode.mjs     switch how @demo/common is installed
├─ scripts/fetch-sourcemaps.mjs  download separately published maps
├─ scripts/coverage-report.mjs e2e + merged Istanbul reports
├─ e2e/                        Playwright specs and the coverage fixture
├─ rstest.config.ts            unit tests (happy-dom) + Istanbul coverage
├─ playwright.config.ts        runs both apps; COVERAGE=true instruments them
└─ rsbuild.shared.ts           dedupe list, source-map extraction, coverage
                               instrumentation: shared by apps, Storybook, Rstest
```

## Quick start

```sh
npm install
npm run common:link        # install common/ as a linked folder (development mode)
npm run build:common       # build common/dist once
npm run storybook:common-dev   # rslib --watch + Storybook on http://localhost:6006
```

Run an app directly: `npm run dev:orders` (http://localhost:3001) or `npm run dev:instruments`
(http://localhost:3002).

## Two ways of working

`common/` is deliberately **not** a workspace. The apps depend on it like any other package, and
`scripts/common-mode.mjs` rewrites that dependency (in both apps' `package.json` and the
lockfile) to switch modes.

| Mode | Command | `@demo/common` resolves to | Use it when |
|---|---|---|---|
| **link** | `npm run common:link` | symlink → `common/` (so `common/dist`) | you are changing `common` |
| **packed** | `npm run common:packed` | a real copy from an `npm pack` tarball in `.local-registry/` | you are only working on the apps; this is what a registry install gives you |
| **packed-split** | `npm run common:packed-split` | as packed, but the package has **no source maps** | trying out separately published maps (see below) |
| **registry** | `node scripts/common-mode.mjs registry ^0.2.0` | `@demo/common@^0.2.0` from your private registry | once a registry exists (see `.npmrc` below) |

Both apps always get the *same* spec, so npm hoists exactly one copy (or link) to the root
`node_modules/@demo/common`. Storybook's root-level `.storybook/preview.tsx` resolves the same one,
and the `npm ls @demo/common` the script prints should show `deduped`.

Commit the mode you want teammates to get. In a real setup that is the registry version, with
link mode used locally and not committed.

### Why nothing is duplicated

`@demo/common` lists React, Salt and `@vuu-ui/*` as **peerDependencies** and has no
`node_modules` of its own. That matters: `PageLayout` (in common) provides vuu's
`ContextPanelContext` and the app's button consumes it. If `common` resolved its own copy of
`@vuu-ui/vuu-ui-controls` (or React), the button would silently get the default context and
log *"no implementation for showContextPanel"*.

As a second guard, the apps, Storybook and Rstest all set rsbuild's `resolve.dedupe` to the list
in `rsbuild.shared.ts` (React, Salt and the vuu packages that hold context or module state).
Every import of those then resolves from the project root, even from a linked `common` that has
its own `node_modules`. If you add a vuu package that provides context, add it to that list.

## Tests and coverage

| Command | What it does | Reports |
|---|---|---|
| `npm test` | Rstest unit tests (`*.test.ts(x)` next to the code, happy-dom) | n/a |
| `npm run test:coverage` | the same, with Istanbul coverage | `coverage/unit/` (html, lcov, json, text) |
| `npm run test:e2e` | Playwright against both apps' dev servers | n/a |
| `npm run test:e2e:coverage` | Playwright with `COVERAGE=true`: instrumented apps | `coverage/e2e/`, and `coverage/merged/` (unit + e2e) |
| `npm run coverage` | both of the above, in order | all three |

Open `coverage/merged/index.html` for the combined picture.

How it fits together:

- **Unit:** `rstest.config.ts` uses `@rstest/coverage-istanbul`. Tests import `@demo/common` from
  `common/src` (alias), so coverage is always for the source, whichever mode is installed.
- **e2e:** with `COVERAGE=true`, `e2eCoverageConfig()` in `rsbuild.shared.ts` adds
  `swc-plugin-coverage-instrument` to the app builds (the same instrumenter Rstest uses, so the
  counters are compatible) and points `@demo/common` at `common/src`. The auto fixture in
  `e2e/fixtures.ts` saves `window.__coverage__` after every test into `coverage/.e2e-raw/`, and
  Playwright's global teardown runs `scripts/coverage-report.mjs`.
- **Merge:** `coverage-report.mjs` merges the raw e2e files with Rstest's
  `coverage/unit/coverage-final.json`. Before merging it does two Windows-specific things:
  - It keeps only real source files. The rsbuild dev server's HMR client is a virtual
    `data:text/javascript,…` module that also gets instrumented, and its "path" makes the HTML
    writer fail with `EINVAL`.
  - It normalises file keys. Rstest reports `c:\…` (sometimes `c:/…`) and the browser build
    reports `C:\…`; unnormalised, the same file is counted twice.
- **Browser:** locally Playwright uses your installed **Edge** (`channel: "msedge"`), so no browser
  download is needed. CI uses `chromium`. Override with `PW_CHANNEL=chrome` (or similar), and run
  `npx playwright install chromium` once if you pick `chromium` locally.
- **Server reuse:** a running `npm run dev:orders` is reused for plain `test:e2e`, but never for
  coverage runs, because an uninstrumented server would produce no coverage. If one is already on
  port 3001 or 3002, stop it first.

### "Cannot find module 'html'"

This error comes from the classic `istanbul-reports` package, which `@rstest/coverage-istanbul`
uses, as do nyc and hand-written Playwright report scripts such as vuu's
`playwright/generate-coverage.cjs`. Its loader is:

```js
create(name, cfg) {
  try {
    Cons = require(path.join(__dirname, "lib", name)); // the built-in reporter
  } catch (e) {
    if (e.code !== "MODULE_NOT_FOUND") throw e;
    Cons = require(name);                              // treat it as a package name
  }
}
```

**The message is almost never about "html".** *Any* `MODULE_NOT_FOUND` while loading the built-in
`lib/html` reporter, including one of *its* dependencies, falls through to `require("html")`. So
the real error is swallowed. Both causes below were reproduced on this machine.

| Symptom | Cause | Fix |
|---|---|---|
| `html`, `html-spa`, `lcov` and `cobertura` fail, each saying *Cannot find module '<its own name>'* (they all load `html-escaper`, directly or through the HTML reporter); `text`, `json`, `json-summary` and `lcovonly` work | a dependency of the HTML reporter can't be resolved from `istanbul-reports`: `html-escaper` or `istanbul-lib-report`. Typical reasons: a partial or corrupted `node_modules` (restored CI cache from a different lockfile, an interrupted install, a Docker layer copying only some packages), an `overrides`/`resolutions` entry pointing `istanbul-lib-report` somewhere incompatible, or a tool that strips files from `node_modules` | reinstall cleanly (`rm -rf node_modules && npm ci`); check with `npm ls istanbul-reports html-escaper istanbul-lib-report`; remove the override or stripping step |
| **every** reporter fails (`Cannot find module 'json-summary'`, `'text'`, …); the build warned *"Dynamic module path: Rspack cannot determine which modules to bundle"* | `istanbul-reports` was **bundled** (by rspack, rslib, rsbuild, esbuild, webpack, …), so `__dirname` no longer points at `node_modules/istanbul-reports` and `lib/<name>` doesn't exist | don't bundle coverage tooling: run report scripts as plain Node (as `e2e/coverage-teardown.ts` does), or mark `istanbul-reports` / `istanbul-lib-*` as `externals` in the bundling config (rslib: `output.externals`; `bundle: false` also avoids it) |
| `Cannot find module 'HTML'`, `'lcov-report'`, … | not a built-in name (names are case-sensitive): `clover`, `cobertura`, `html`, `html-spa`, `json`, `json-summary`, `lcov`, `lcovonly`, `none`, `teamcity`, `text`, `text-lcov`, `text-summary` | use one of those |

**On CI (e.g. Bamboo) start with `scripts/diagnose-istanbul.cjs`.** It is dependency-free and
changes nothing, so you can copy it into any repo. Add it as a step immediately before the coverage
step, with the same working directory, user and environment:

```sh
node scripts/diagnose-istanbul.cjs   # exits 1 if any reporter fails to load
```

It prints:
- Node, platform, `NODE_ENV`, `NODE_OPTIONS` and `npm_config_omit`.
- Which copy of `istanbul-reports` each consumer resolves (the root, `@rstest/coverage-istanbul`,
  `nyc`, plus any directories you pass as arguments), and whether there are several copies.
- Whether `html-escaper` and `istanbul-lib-report` resolve from each copy, and whether the HTML
  reporter's files are readable.
- Every built-in reporter, each loaded twice: through `create()`, then directly, so the hidden real
  error and its require stack are printed.

If every reporter loads in that step but the coverage step still fails, the coverage step is not
using those files. It is bundled, or runs from another directory, another Node version or another
`NODE_OPTIONS`, and the "environment" block shows which.

**Find the real error in one line.** Run this from the project root; it resolves the reporter
the way `@rstest/coverage-istanbul` does:

```sh
node -e "const r=require('module').createRequire(require('path').resolve('node_modules/@rstest/coverage-istanbul/'));const p=r.resolve('istanbul-reports/lib/html');console.log(p);require(p);console.log('html reporter loads OK')"
```

A broken install prints the module that is really missing, for example
`Cannot find module 'html-escaper'`. For a nyc or hand-written script, replace
`@rstest/coverage-istanbul` with the package or folder that requires `istanbul-reports`.
`scripts/coverage-report.mjs` does the same check automatically. Its `createReport()` wrapper
turns the misleading message into either *"reporter "html" exists … but failed to load: Cannot
find module 'html-escaper'"* or *"… istanbul-reports has probably been bundled"*.

**What does *not* cause it, tested here:**
- Rstest itself: it keeps `node_modules` external, so importing `istanbul-reports` in a test
  works under both `happy-dom` and `node`.
- Adding `istanbul-reports` to `resolve.dedupe`.
- Vitest 5: `@vitest/coverage-istanbul` ships its own reporter table, where `html` is built in.
  If you hit this on Vitest, check that `vitest` and `@vitest/coverage-*` versions match; older
  coverage providers used the classic `istanbul-reports`.

## Storybook and hot reload

Stories live next to their components: `common/src/**/*.stories.tsx` (Common/PageLayout,
Common/FilterSettingsPanel) and `packages/*/src/App.stories.tsx` (Apps/Orders, Apps/Instruments,
where the apps are treated as large components).

| Command | What `@demo/common` is | HMR on a change in `common/src` |
|---|---|---|
| `npm run storybook` | whatever the current mode installed | none in packed mode (by design: it is a fixed version) |
| `npm run storybook:common-dev` | link mode, `common/dist` rebuilt by `rslib build --watch` | yes, about 0.5 s: rslib rewrites `dist`, Storybook's rspack sees the changed file and hot-updates it without a page reload |
| `npm run storybook:common-src` | `common/src` directly (alias, `COMMON_SOURCE=true`) | yes, fastest, with React Fast Refresh keeping state; no build step, but it is not the code you publish |

Notes:

- **Use `storybook:common-dev` when you need to test the build output.** It runs the same files you
  will publish (bundleless ESM, CSS imports, `.d.ts`). Use `storybook:common-src` for quick UI work.
- **Why link mode hot-reloads:** rspack follows the symlink to the real path `common/dist/...`.
  That path is outside `node_modules`, so it is watched like your own code. In packed mode the
  files really are in `node_modules`, which the bundler treats as immutable and does not watch.
- **Stories in `common/src` always import the component source** (`./PageLayout`). The app stories
  import `@demo/common`, so they show whichever build the current mode installed.
- **The app dev servers** (`npm run dev:orders`) hot-reload the same way. Run `npm run dev:common`
  in a second terminal while in link mode.

## Source maps

### What is built

`common/rslib.config.ts` emits **separate** `.map` files (`devtool: "source-map"`), never inline
maps. Each one has `sourcesContent` embedded, so the map works without the original files. Each
`.js` / `.css` file ends with a **relative** comment:

```js
//# sourceMappingURL=PageLayout.js.map
```

The consuming builds (`packages/*/rsbuild.config.ts` and `.storybook/main.ts`) turn on
`output.sourceMap.extract` for `@demo/common` (see `rsbuild.shared.ts`). Rspack then reads those
maps and chains them into the app's own maps. In devtools you see
`common/src/browser/page-layout/PageLayout.tsx`, not `dist/*.js`. This works in all modes; in packed mode
the paths show as `node_modules/@demo/common/src/...`.

### Local / default publishing: maps inside the package

`npm run common:packed`, or `npm publish` from `common/`, ships `dist/**` including every
`.map`, plus `src/` (so the `.d.ts.map` files give your editor "go to definition" into real
source). Nothing else is needed.

### Publishing maps separately

Use this when you don't want to ship source maps or source to everyone who installs the package,
or want a smaller tarball.

```sh
cd common
node scripts/pack.mjs --split-sourcemaps          # or: npm run pack:split-sourcemaps
```

This produces:

- `.local-registry/demo-common-<version>.tgz`: `dist/` **without** `.map` files and without
  `src/` (and without `.d.ts.map`, which would point at the missing `src`). The JS still carries
  its relative `sourceMappingURL` comment.
- `.local-registry/sourcemaps/@demo/common/<version>/**.map`: the maps, laid out with the same
  paths as `dist/`, ready to upload.

**To publish:**

1. `npm publish .local-registry/demo-common-<version>.tgz` to the private registry.
2. Upload the `sourcemaps/` tree to any static HTTP store, under
   `${SOURCEMAP_BASE_URL}/@demo/common/<version>/<path>.map`. The store could be an Artifactory or
   Nexus "raw" repo, S3 or Azure Blob behind auth, or an internal web server. `pack.mjs` prints an
   example `curl -T` loop. In CI, run both steps from the same job so the version always matches.

**To consume:**

1. Set the location once. Either put it in the root `package.json` `"config": { "sourcemapBaseUrl": "…" }`,
   which is currently the placeholder `https://artifacts.example.internal/sourcemaps`, or export
   `SOURCEMAP_BASE_URL`.
2. Run `npm run sourcemaps:fetch` after `npm install`. A `postinstall` hook is a good place for it.
   For each installed package listed in `scripts/fetch-sourcemaps.mjs`, it reads the version, finds
   every relative `sourceMappingURL`, and downloads the map next to the JS, exactly where the comment
   says it is. Linked packages are skipped because they already have their maps. The script does
   nothing while the placeholder is set, and only warns about maps it can't find.
3. Build or run as usual. Without the maps the build still succeeds: rspack prints
   *"Failed to read …map"* warnings and the app's maps stop at `dist/*.js`. With them, you get the
   original `.tsx`.

All of this was tested locally. `npm run common:packed-split` installed the package with no maps,
then `SOURCEMAP_BASE_URL=http://127.0.0.1:8085 npm run sourcemaps:fetch` fetched them from a plain
static server serving `.local-registry/sourcemaps`. Rebuilding then showed `PageLayout.tsx` in the
app's maps again.

**Why a download step rather than an absolute `sourceMappingURL=https://…`?** The library code is
always **re-bundled** by the app. Rspack's source-map extraction reads files, not URLs, so a remote
URL in the library would be ignored at build time. Browser devtools can fetch an absolute URL, but
only for files loaded as they are, which this library never is. If you *also* want to keep the
**apps'** production maps private, that is a separate step: build the app with
`output.sourceMap.js: "hidden-source-map"`, upload the app's maps, and either load them manually
in devtools or append an internal URL with rspack's `SourceMapDevToolPlugin({ append: "\n//# sourceMappingURL=https://…/[url]" })`.
Error-reporting tools (Sentry and similar) take the app's maps through their own upload CLI. The
library maps chained into them by step 3 come along automatically.

## Public API and version bumps (API Extractor)

`@demo/common` has two entry points, and [API Extractor](https://api-extractor.com/) records the
public API of each, from the `.d.ts` files rslib emits, in `common/api/definition/`:

| Import | Source | Definition | Config |
|---|---|---|---|
| `@demo/common/shared` | `src/shared/index.ts` | [`shared.api.md`](common/api/definition/shared.api.md) | `api/shared.api-extractor.json` |
| `@demo/common/browser` | `src/browser/index.ts` | [`browser.api.md`](common/api/definition/browser.api.md) | `api/browser.api-extractor.json` |

The definitions are committed, so every API change is visible in code review. `common`'s
`build` script runs [`common/api/apiCheck.mjs`](common/api/apiCheck.mjs) straight after `rslib build`.
That script fails the build when:

0. **An entry point has no config.** Every subpath in `package.json` `"exports"` needs an
   `api/<name>.api-extractor.json` (extending `api-extractor.base.json`), and every config needs
   an export, so a new entry point can't be published unchecked.
1. **An API changed but its definition wasn't committed.** Fix: build locally, which updates
   `api/definition/*.api.md`, and commit the files.
2. **The version wasn't bumped enough for the change.** It compares every definition with the one at
   the baseline commit, classifies every export, and checks `version` in `common/package.json`
   against the baseline's version. All entry points share one version, so the biggest change wins:

   | Change | Examples | Needed from 1.0.0 | Needed below 1.0.0 |
   |---|---|---|---|
   | breaking | entry point removed, export removed or renamed, prop removed or made required, type changed, `@public` → `@beta` | major | minor |
   | additive | new entry point, new export, new **optional** interface member | minor | patch |
   | none | docs or implementation only | none | none |

   Below 1.0.0 everything moves down one level because `^0.1.0` accepts `0.1.x` but not `0.2.0`.
   The classifier is deliberately conservative: an interface change it can't prove additive
   (a member whose type spans several lines, for example) counts as breaking.
3. **API Extractor reports an error.** Every export needs a release tag (`/** @public */`), and
   types used by the API must be exported (`ae-forgotten-export`).

**Baseline:** the merge base of `HEAD` and `API_BASE_REF` (default `origin/main`), which is where a
feature branch started. On `main` itself, it is `HEAD` when `common/` has uncommitted changes,
otherwise `HEAD^`, the state before the commit being built. To compare with the last release
instead, set `API_BASE_REF` to that release's tag.

| | Command | Behaviour |
|---|---|---|
| local | `npm run build:common` / `npm run api:update` | updates `api/definition/*.api.md`; a missing version bump is only a warning |
| CI | `npm run api:check`, or any build with `CI` or `bamboo_buildKey` set | strict: definitions must match, version must be bumped |

Example failure:

```
=== API version check (strict)
baseline: 1.0.0 at 485b57119 (origin/main)
current:  1.1.0 (minor bump)
  breaking ./browser VuuThemeProvider: removed
  breaking ./browser VuuThemeProviderProps: removed
  additive ./shared FILTER_LIMIT: added
required: major bump

API check FAILED:
  - the API change needs a major version bump, but the version went 1.0.0 -> 1.1.0. Set "version" in common/package.json to at least 2.0.0.
```

**Bamboo:** add a script task with `npm ci` followed by `npm run api:check`. The task needs git
history back to the baseline. Bamboo's default checkout has it; if you turned on shallow clones,
run `git fetch --unshallow origin main` first. Bamboo checkouts may have no `origin/main`
remote-tracking ref. The robust option is to fetch the target branch and point at `FETCH_HEAD`:

```sh
git fetch origin main      # on PR builds: "$bamboo_repository_pr_targetBranch"
API_BASE_REF=FETCH_HEAD npm run api:check
```

## Private registry setup (when you have one)

`common/package.json` has a placeholder `publishConfig.registry` (`https://npm.example.internal/`).
Replace it, and give consumers a `.npmrc`:

```ini
@demo:registry=https://npm.example.internal/
//npm.example.internal/:_authToken=${NPM_TOKEN}
```

Then `npm publish` from `common/` (its `prepack` script builds first), and switch the apps with
`node scripts/common-mode.mjs registry ^0.2.0`.

## Things learned while setting this up

- **The `@vuu-ui` 4.3.3 packages list `@vuu-ui/vuu-protocol-types` only as a devDependency.**
  Without installing it yourself, part of their types silently become `any`. It is in the root
  `package.json` here.
- **vuu's `ColumnFilter` only uses the server-side typeahead when given a `table`.** Without one
  (as here, with local data) it renders plain inputs, so no Vuu server is needed.
- **`storybook-react-rsbuild` only picks up a root `rsbuild.config.ts`.** Since there is none here,
  `.storybook/main.ts` adds `pluginReact()` itself. Without it, stories fail with
  *"React is not defined"*.
- **Never put `@demo/common` in the root `package.json` as well as in the apps.** npm writes a
  different relative `file:` spec there, and `npm install` then loops forever.
  `common-mode.mjs` only targets the app workspaces, and hoisting covers Storybook.
- **Rstest 0.12 needs `happy-dom` 20** (peer `^20.8.3`); 21 fails with `ERESOLVE`.
- **rspack warns once about a dynamic `import(url)` in `@vuu-ui/vuu-utils/feature-utils.js`.** It
  comes from vuu and is harmless here.
