import { pluginReact } from "@rsbuild/plugin-react";
import { defineConfig } from "@rslib/core";

/**
 * Bundleless ESM build: one output module per source module, so consumers
 * tree-shake normally and stack traces map back to individual files.
 *
 * Source maps are always emitted as separate `.map` files (never inline),
 * with `sourcesContent` embedded, and referenced by a *relative*
 * `//# sourceMappingURL=` comment. Whether those .map files travel inside the
 * npm tarball or are published separately is decided at pack time; see
 * README.md, "Source maps".
 */
export default defineConfig({
  lib: [
    {
      format: "esm",
      bundle: false,
      dts: true,
      source: {
        entry: {
          index: [
            "./src/**/*.{ts,tsx,css}",
            "!./src/**/*.stories.tsx",
            "!./src/**/*.test.{ts,tsx}",
          ],
        },
        tsconfigPath: "./tsconfig.build.json",
      },
    },
  ],
  output: {
    target: "web",
    sourceMap: {
      js: "source-map",
      css: true,
    },
  },
  plugins: [pluginReact()],
});
