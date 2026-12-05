import { SaltProviderNext } from "@salt-ds/core";
import type { ReactNode } from "react";

import "@vuu-ui/vuu-icons/style";
import "@vuu-ui/vuu-theme/style";

export interface VuuThemeProviderProps {
  children: ReactNode;
  density?: "high" | "medium" | "low" | "touch";
  mode?: "light" | "dark";
}

/** Salt + vuu theme setup, shared by both apps and the Storybook decorator. */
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
