import path from "node:path";
import { createRequire } from "node:module";
import type { RsbuildConfig } from "@rsbuild/core";

const require = createRequire(import.meta.url);
const root = import.meta.dirname;

/**
 * Re-use the source maps that ship with @demo/common's dist files.
 * Matches both the symlinked folder (common/dist) and an installed copy
 * (node_modules/@demo/common/dist).
 */
export const commonSourceMapExtract = {
  include: [
    /[\\/]common[\\/]dist[\\/]/,
    /[\\/]node_modules[\\/]@demo[\\/]common[\\/]dist[\\/]/,
  ],
};

/**
 * Packages that must exist exactly once in a bundle. Every import of these is
 * resolved from the project root, even when the importer is a linked
 * @demo/common that has its own node_modules. Needed for anything that holds
 * React context or module-level state: vuu's ContextPanelContext lives in
 * vuu-ui-controls, its layout dispatch in vuu-layout, and so on.
 *
 * Used by the apps, Storybook and Rstest so all three see the same modules.
 */
export const dedupe = [
  "react",
  "react-dom",
  "@salt-ds/core",
  "@vuu-ui/vuu-data-local",
  "@vuu-ui/vuu-filters",
  "@vuu-ui/vuu-layout",
  "@vuu-ui/vuu-shell",
  "@vuu-ui/vuu-table",
  "@vuu-ui/vuu-ui-controls",
  "@vuu-ui/vuu-utils",
];

/** Source that coverage is reported for (unit and e2e). */
export const coverageInclude = [
  "common/src/**/*.{ts,tsx}",
  "packages/*/src/**/*.{ts,tsx}",
];
export const coverageExclude = [
  "**/*.stories.tsx",
  "**/*.test.{ts,tsx}",
  "**/*.d.ts",
  "**/index.ts",
  "**/node_modules/**",
];

/**
 * COVERAGE=true: instrument the app build with Istanbul counters (the same
 * SWC plugin @rstest/coverage-istanbul uses), and point @demo/common at its
 * source so e2e coverage maps to common/src rather than common/dist.
 * Playwright then reads `window.__coverage__` after each test.
 */
export const e2eCoverageConfig = (): RsbuildConfig =>
  process.env.COVERAGE === "true"
    ? {
        resolve: {
          alias: { "@demo/common": path.join(root, "common/src/index.ts") },
        },
        tools: {
          swc: {
            jsc: {
              experimental: {
                plugins: [
                  [
                    require.resolve("swc-plugin-coverage-instrument"),
                    { unstableExclude: coverageExclude },
                  ],
                ],
              },
            },
          },
        },
      }
    : {};
