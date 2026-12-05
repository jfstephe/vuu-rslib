# vuu-rslib

A small repro workspace for using [`@vuu-ui`](https://github.com/finos/vuu/tree/main/vuu-ui) 4.3.3 packages with:

- a **shared component library** (`common/`, published as `@demo/common`) built with **rslib**,
- two **rsbuild** React apps (`packages/app-orders`, `packages/app-instruments`) that consume it,
- **Storybook** (`storybook-react-rsbuild`) showing both the library's components and the apps.

Each app renders a vuu `Table` (mock data in an `ArrayDataSource`) inside `PageLayout`, the
page frame from `@demo/common`. A **Filters** button in the app calls vuu's `useContextPanel()`,
and `PageLayout` (which wraps everything in a vuu `ContextPanelProvider`) opens
`FilterSettingsPanel`, vuu `FilterContainer` + `ColumnFilter`s, in a side panel. Applying a
filter calls `dataSource.setFilter()`.

```
vuu-rslib/
├─ common/                     @demo/common: publishable, NOT an npm workspace
│  ├─ src/page-layout/         PageLayout (ContextPanelProvider + vuu ContextPanel)
│  ├─ src/filter-settings/     FilterSettingsPanel (vuu FilterContainer)
│  ├─ src/theme/               VuuThemeProvider (Salt + vuu theme CSS)
│  ├─ rslib.config.ts          bundleless ESM + .d.ts + external source maps
│  └─ scripts/pack.mjs         npm pack, optionally with source maps split out
├─ packages/
│  ├─ app-orders/              rsbuild app, port 3001
│  └─ app-instruments/         rsbuild app, port 3002
├─ .storybook/                 stories from common/src and packages/*/src
├─ scripts/common-mode.mjs     switch how @demo/common is installed
├─ scripts/fetch-sourcemaps.mjs  download separately published maps
└─ rsbuild.shared.ts           source-map extraction rule shared by apps + Storybook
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
| **registry** | `node scripts/common-mode.mjs registry ^0.1.0` | `@demo/common@^0.1.0` from your private registry | once a registry exists (see `.npmrc` below) |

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
log *"no implementation for showContextPanel"*. If you ever do run `npm install` inside
`common/` and see that, delete `common/node_modules`, or add
`resolve: { dedupe: ["react", "react-dom", "@vuu-ui/vuu-ui-controls"] }` to the rsbuild configs.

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
`common/src/page-layout/PageLayout.tsx`, not `dist/*.js`. This works in all modes; in packed mode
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

## Private registry setup (when you have one)

`common/package.json` has a placeholder `publishConfig.registry` (`https://npm.example.internal/`).
Replace it, and give consumers a `.npmrc`:

```ini
@demo:registry=https://npm.example.internal/
//npm.example.internal/:_authToken=${NPM_TOKEN}
```

Then `npm publish` from `common/` (its `prepack` script builds first), and switch the apps with
`node scripts/common-mode.mjs registry ^0.1.0`.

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
- **rspack warns once about a dynamic `import(url)` in `@vuu-ui/vuu-utils/feature-utils.js`.** It
  comes from vuu and is harmless here.
