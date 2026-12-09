import { SaltProviderNext } from "@salt-ds/core";
import type { ReactNode } from "react";

import "@vuu-ui/vuu-icons/style";
import "@vuu-ui/vuu-theme/style";

/** Props for {@link VuuThemeProvider}. @public */
export interface VuuThemeProviderProps {
  /** The themed content. */
  children: ReactNode;
  /** Salt density; vuu is designed for "high". */
  density?: "high" | "medium" | "low" | "touch";
  /** Light or dark mode. */
  mode?: "light" | "dark";
}

/**
 * Salt + vuu theme setup, shared by both apps and the Storybook decorator.
 * @public
 */
export const VuuThemeProvider = ({
  children,
  density = "high",
  mode = "light",
}: VuuThemeProviderProps) => (
  <SaltProviderNext
    accent="teal"
    corner="rounded"
    density={density}
    mode={mode}
    theme="vuu-theme"
  >
    {children}
  </SaltProviderNext>
);
