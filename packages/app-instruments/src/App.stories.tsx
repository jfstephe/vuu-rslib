import type { Meta, StoryObj } from "storybook-react-rsbuild";
import { App, createDataSource } from "./App";

const meta = {
  title: "Apps/Instruments",
  component: App,
} satisfies Meta<typeof App>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const TenRows: Story = {
  args: { dataSource: createDataSource(10) },
};
