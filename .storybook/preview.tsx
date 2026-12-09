import { VuuThemeProvider } from "@demo/common/browser";
import type { Preview } from "storybook-react-rsbuild";

const preview: Preview = {
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <VuuThemeProvider>
        <div style={{ height: "100vh" }}>
          <Story />
        </div>
      </VuuThemeProvider>
    ),
  ],
};

export default preview;
