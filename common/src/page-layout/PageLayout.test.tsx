import { describe, expect, it } from "@rstest/core";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useContextPanel } from "@vuu-ui/vuu-ui-controls";
import { PageLayout } from "./PageLayout";

const OpenButton = () => {
  const showContextPanel = useContextPanel();
  return (
    <button
      type="button"
      onClick={() => showContextPanel(<p>panel content</p>, "Panel title")}
    >
      open
    </button>
  );
};

const panelIsOpen = (container: HTMLElement) =>
  container.querySelector(".vuuContextPanel-expanded") !== null;

describe("PageLayout", () => {
  it("renders the title, actions and children", () => {
    render(
      <PageLayout title="My page" actions={<span>action</span>}>
        <p>body</p>
      </PageLayout>,
    );
    expect(screen.getByRole("heading", { name: "My page" })).toBeTruthy();
    expect(screen.getByText("action")).toBeTruthy();
    expect(screen.getByText("body")).toBeTruthy();
  });

  it("opens the context panel from a descendant via useContextPanel", () => {
    const { container } = render(
      <PageLayout title="t" actions={<OpenButton />}>
        <p>body</p>
      </PageLayout>,
    );
    expect(panelIsOpen(container)).toBe(false);

    fireEvent.click(screen.getByText("open"));

    expect(panelIsOpen(container)).toBe(true);
    expect(screen.getByText("Panel title")).toBeTruthy();
    expect(screen.getByText("panel content")).toBeTruthy();
  });

  it("closes the panel from its close button", () => {
    const { container } = render(
      <PageLayout
        title="t"
        defaultPanel={{ title: "Initial", content: <p>initial</p> }}
      >
        <p>body</p>
      </PageLayout>,
    );
    expect(panelIsOpen(container)).toBe(true);

    const close = container.querySelector(".vuuContextPanel-close");
    expect(close).toBeTruthy();
    act(() => fireEvent.click(close as Element));

    expect(panelIsOpen(container)).toBe(false);
  });

  it("ignores registered component names (string content)", () => {
    const warnings: unknown[] = [];
    const original = console.warn;
    console.warn = (...args: unknown[]) => warnings.push(args[0]);
    try {
      const ShowByName = () => {
        const show = useContextPanel();
        return (
          <button type="button" onClick={() => show("SomeComponent", "x")}>
            by name
          </button>
        );
      };
      const { container } = render(
        <PageLayout title="t" actions={<ShowByName />}>
          <p>body</p>
        </PageLayout>,
      );
      fireEvent.click(screen.getByText("by name"));
      expect(panelIsOpen(container)).toBe(false);
      expect(String(warnings[0])).toContain("only React elements");
    } finally {
      console.warn = original;
    }
  });
});
