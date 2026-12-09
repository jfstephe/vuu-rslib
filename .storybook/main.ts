import path from "node:path";
import { mergeRsbuildConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import type { StorybookConfig } from "storybook-react-rsbuild";
import { commonSourceMapExtract, dedupe } from "../rsbuild.shared.ts";

/**
 * COMMON_SOURCE=true  -> "@demo/common/<entry>" resolves to common/src/<entry> (fastest
 *                        HMR, no build step, but it is not what you publish).
 * otherwise           -> "@demo/common" resolves through node_modules, i.e.
 *                        to whatever scripts/common-mode.mjs installed:
 *                          link   -> common/dist (rebuilt by `rslib --watch`)
 *                          packed -> an installed copy of the tarball
 */
const useCommonSource = process.env.COMMON_SOURCE === "true";
const root = path.resolve(import.meta.dirname, "..");

const config: StorybookConfig = {
  stories: [
    "../common/src/**/*.stories.tsx",
    "../packages/*/src/**/*.stories.tsx",
  ],
  framework: { name: "storybook-react-rsbuild", options: {} },
  typescript: { reactDocgen: "react-docgen" },
  rsbuildFinal: (config) =>
    mergeRsbuildConfig(config, {
      // there is no root rsbuild.config.ts for the builder to pick up, so add
      // the React plugin (automatic JSX runtime + fast refresh) here
      plugins: [pluginReact()],
      resolve: {
        dedupe,
        ...(useCommonSource
          ? { alias: { "@demo/common": path.join(root, "common/src") } }
          : {}),
      },
      output: {
        sourceMap: {
          js: "cheap-module-source-map",
          css: true,
          extract: commonSourceMapExtract,
        },
      },
    }),
};

export default config;
