import { describe, expect, it, rstest } from "@rstest/core";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { FilterSettingsPanel } from "./FilterSettingsPanel";

const columns: ColumnDescriptor[] = [
  { name: "ric", label: "RIC", serverDataType: "string" },
  { name: "quantity", label: "Quantity", serverDataType: "int" },
];

const renderPanel = () => {
  const onFilterApplied = rstest.fn();
  const onFilterCleared = rstest.fn();
  const result = render(
    <FilterSettingsPanel
      columns={columns}
      onFilterApplied={onFilterApplied}
      onFilterCleared={onFilterCleared}
    />,
  );
  return { ...result, onFilterApplied, onFilterCleared };
};

describe("FilterSettingsPanel", () => {
  it("renders one labelled filter per column, with its operator", () => {
    const { container } = renderPanel();
    expect(screen.getByText("RIC (=)")).toBeTruthy();
    expect(screen.getByText("Quantity (>=)")).toBeTruthy();
    expect(container.querySelectorAll("input")).toHaveLength(2);
  });

  it("applies a filter clause when a value is committed", () => {
    const { container, onFilterApplied } = renderPanel();
    const [ricInput] = container.querySelectorAll("input");
    fireEvent.change(ricInput, { target: { value: "VOD.L" } });
    fireEvent.keyDown(ricInput, { key: "Enter" });

    expect(onFilterApplied).toHaveBeenCalledTimes(1);
    expect(onFilterApplied.mock.calls[0][0]).toMatchObject({
      column: "ric",
      op: "=",
      value: "VOD.L",
    });
  });

  it("clears every filter", () => {
    const { onFilterCleared } = renderPanel();
    fireEvent.click(screen.getByRole("button", { name: /clear all/i }));
    expect(onFilterCleared).toHaveBeenCalledTimes(1);
  });
});
