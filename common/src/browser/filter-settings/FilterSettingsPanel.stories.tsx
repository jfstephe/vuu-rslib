import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import type { Meta, StoryObj } from "storybook-react-rsbuild";
import { fn } from "storybook/test";
import { PageLayout } from "../page-layout";
import { FilterSettingsPanel } from "./FilterSettingsPanel";

const columns: ColumnDescriptor[] = [
  { name: "ric", label: "RIC", serverDataType: "string" },
  { name: "ccy", label: "Currency", serverDataType: "string" },
  { name: "quantity", label: "Quantity", serverDataType: "int" },
];

const meta = {
  title: "Common/FilterSettingsPanel",
  component: FilterSettingsPanel,
  args: {
    columns,
    onFilterApplied: fn(),
    onFilterCleared: fn(),
  },
  // shown inside the PageLayout context panel, which is where it is used
  render: (args) => (
    <PageLayout
      title="FilterSettingsPanel"
      defaultPanel={{
        title: "Filters",
        content: <FilterSettingsPanel {...args} />,
      }}
    >
      <div style={{ padding: 16 }}>
        Applied filters are reported in the Actions tab.
      </div>
    </PageLayout>
  ),
} satisfies Meta<typeof FilterSettingsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
