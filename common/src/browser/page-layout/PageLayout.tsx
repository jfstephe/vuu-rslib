import { ContextPanel } from "@vuu-ui/vuu-shell";
import {
  ContextPanelProvider,
  type ShowContextPanel,
} from "@vuu-ui/vuu-ui-controls";
import {
  type HTMLAttributes,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useState,
} from "react";

import "./PageLayout.css";

const classBase = "demoPageLayout";

/**
 * What the context panel is showing.
 * @public
 */
export interface PageLayoutPanel {
  /** Rendered as the panel body. */
  content: ReactElement;
  /** Shown in the panel header. */
  title: string;
}

/** Props for {@link PageLayout}. @public */
export interface PageLayoutProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Controls rendered at the right of the page header (buttons etc.). */
  actions?: ReactNode;
  /** The page content, usually a table. */
  children: ReactNode;
  /** Initial context panel, mainly useful for Storybook. */
  defaultPanel?: PageLayoutPanel;
  /** Shown in the page header. */
  title: ReactNode;
}

/**
 * A page frame: header (title + actions), a main content area and a context
 * panel that slides in on the right.
 *
 * Everything rendered inside a PageLayout (children *and* actions) sits within
 * a vuu ContextPanelProvider, so any descendant can call
 * `useContextPanel()(element, title)` from `@vuu-ui/vuu-ui-controls` to open
 * the side panel. The panel is closed via its close button (which calls
 * `useHideContextPanel()`), or by Escape.
 *
 * @public
 */
export const PageLayout = ({
  actions,
  children,
  className,
  defaultPanel,
  title,
  ...htmlAttributes
}: PageLayoutProps) => {
  const [panel, setPanel] = useState<PageLayoutPanel | undefined>(defaultPanel);

  const showContextPanel = useCallback<ShowContextPanel>((content, title) => {
    if (isValidElement(content)) {
      setPanel({ content, title });
    } else {
      console.warn(
        `[PageLayout] only React elements are supported, not registered component '${content}'`,
      );
    }
  }, []);

  const hideContextPanel = useCallback(() => setPanel(undefined), []);

  return (
    <ContextPanelProvider
      hideContextPanel={hideContextPanel}
      showContextPanel={showContextPanel}
    >
      <div
        {...htmlAttributes}
        className={[classBase, className].filter(Boolean).join(" ")}
      >
        <header className={`${classBase}-header`}>
          <h1 className={`${classBase}-title`}>{title}</h1>
          <div className={`${classBase}-actions`}>{actions}</div>
        </header>
        <div className={`${classBase}-body`}>
          <main className={`${classBase}-main`}>{children}</main>
          <ContextPanel
            className={`${classBase}-contextPanel`}
            content={panel?.content}
            expanded={panel !== undefined}
            title={panel?.title}
          />
        </div>
      </div>
    </ContextPanelProvider>
  );
};
