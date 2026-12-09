import { VuuThemeProvider } from "@demo/common/browser";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

import "./index.css";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <VuuThemeProvider>
        <App />
      </VuuThemeProvider>
    </StrictMode>,
  );
}
