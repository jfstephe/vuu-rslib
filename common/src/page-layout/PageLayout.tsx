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

interface PanelState {
  content: ReactElement;
  title: string;
}

export interface PageLayoutProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Controls rendered at the right of the page header (buttons etc.). */
  actions?: ReactNode;
  children: ReactNode;
  /** Initial context panel, mainly useful for Storybook. */
  defaultPanel?: PanelState;
  title: ReactNode;
}

/**
 * A page frame: header (title + actions), a main content area and a context
 * panel that slides in on the right.
 *
 * Everything rendered inside a PageLayout (children *and* actions) sits within
 * a vuu ContextPanelProvider, so any descendant can call
 * `useContextPanel()(element, title)` from @vuu-ui/vuu-ui-controls to open the
 * side panel. The panel is closed via its close button (which calls
 * `useHideContextPanel()`), or by Escape.
 */
export const PageLayout = ({
  actions,
  children,
  className,
  defaultPanel,
  title,
  ...htmlAttributes
}: PageLayoutProps) => {
  const [panel, setPanel] = useState<PanelState | undefined>(defaultPanel);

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
