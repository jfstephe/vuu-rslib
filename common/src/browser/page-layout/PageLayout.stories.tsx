import { Button } from "@salt-ds/core";
import { useContextPanel } from "@vuu-ui/vuu-ui-controls";
import type { Meta, StoryObj } from "storybook-react-rsbuild";
import { PageLayout } from "./PageLayout";

const OpenPanelButton = () => {
  const showContextPanel = useContextPanel();
  return (
    <Button
      onClick={() =>
        showContextPanel(
          <div style={{ padding: 16 }}>Any React element can go here.</div>,
          "Context panel",
        )
      }
    >
      Open panel
    </Button>
  );
};

const meta = {
  title: "Common/PageLayout",
  component: PageLayout,
  args: {
    title: "Page title",
    actions: <OpenPanelButton />,
    children: <div style={{ padding: 16 }}>Page content</div>,
  },
} satisfies Meta<typeof PageLayout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithPanelOpen: Story = {
  args: {
    defaultPanel: {
      title: "Context panel",
      content: <div style={{ padding: 16 }}>Opened by default</div>,
    },
  },
};
