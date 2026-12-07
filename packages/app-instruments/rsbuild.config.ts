import { defineConfig, mergeRsbuildConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import {
  commonSourceMapExtract,
  dedupe,
  e2eCoverageConfig,
} from "../../rsbuild.shared.ts";

export default mergeRsbuildConfig(
  defineConfig({
    plugins: [pluginReact()],
    html: { title: "Instruments" },
    server: { port: 3002 },
    resolve: { dedupe },
    source: { entry: { index: "./src/index.tsx" } },
    output: {
      sourceMap: {
        js:
          process.env.NODE_ENV === "production"
            ? "source-map"
            : "cheap-module-source-map",
        css: true,
        // pull @demo/common's own .map files into this app's source maps, so
        // devtools show common/src/*.tsx rather than common/dist/*.js
        extract: commonSourceMapExtract,
      },
    },
  }),
  // COVERAGE=true only: Istanbul instrumentation for Playwright
  e2eCoverageConfig(),
);
