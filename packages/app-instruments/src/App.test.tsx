import { describe, expect, it } from "@rstest/core";
import { fireEvent, render, screen } from "@testing-library/react";
import { App, createDataSource } from "./App";

describe("Instruments App", () => {
  it("renders inside PageLayout with a Filters action", () => {
    render(<App dataSource={createDataSource(5)} />);
    expect(screen.getByRole("heading", { name: "Instruments" })).toBeTruthy();
    expect(screen.getByTestId("open-filters")).toBeTruthy();
  });

  it("opens the filter settings in the context panel", () => {
    const { container } = render(<App dataSource={createDataSource(5)} />);
    fireEvent.click(screen.getByTestId("open-filters"));
    expect(container.querySelector(".vuuContextPanel-expanded")).toBeTruthy();
    expect(screen.getByText("Instruments filters")).toBeTruthy();
  });
});
