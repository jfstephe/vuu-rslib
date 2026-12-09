import { FilterSettingsPanel, PageLayout } from "@demo/common/browser";
import { countFilterClauses } from "@demo/common/shared";
import { Button } from "@salt-ds/core";
import { ArrayDataSource } from "@vuu-ui/vuu-data-local";
import type { DataSource } from "@vuu-ui/vuu-data-types";
import type { FilterContainerFilter } from "@vuu-ui/vuu-filter-types";
import { Table } from "@vuu-ui/vuu-table";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { useContextPanel } from "@vuu-ui/vuu-ui-controls";
import { useCallback, useMemo, useRef, useState } from "react";
import { instrumentColumns, createInstruments } from "./mockData";

import "./App.css";

export const createDataSource = (rowCount?: number) =>
  new ArrayDataSource({
    columnDescriptors: instrumentColumns,
    data: createInstruments(rowCount),
    keyColumn: "ric",
  });

interface FilterButtonProps {
  dataSource: DataSource;
  onFilterCountChange: (count: number) => void;
}

/**
 * Lives in the app, but opens a panel that PageLayout (from @demo/common)
 * renders: this only works if both resolve the *same* @vuu-ui/vuu-ui-controls
 * module instance, i.e. the same ContextPanelContext object.
 */
const FilterButton = ({ dataSource, onFilterCountChange }: FilterButtonProps) => {
  const showContextPanel = useContextPanel();
  const filterRef = useRef<FilterContainerFilter | undefined>(undefined);

  const applyFilter = useCallback(
    (filter?: FilterContainerFilter) => {
      filterRef.current = filter;
      if (filter) {
        dataSource.setFilter?.(filter);
      } else {
        dataSource.clearFilter?.();
      }
      onFilterCountChange(countFilterClauses(filter));
    },
    [dataSource, onFilterCountChange],
  );

  const openFilters = () =>
    showContextPanel(
      <FilterSettingsPanel
        columns={instrumentColumns}
        filter={filterRef.current}
        onFilterApplied={applyFilter}
        onFilterCleared={() => applyFilter(undefined)}
      />,
      "Instruments filters",
    );

  return (
    <Button data-testid="open-filters" onClick={openFilters}>
      Filters
    </Button>
  );
};

export interface AppProps {
  /** Supply your own DataSource, e.g. from a Storybook story. */
  dataSource?: DataSource;
}

export const App = ({ dataSource: dataSourceProp }: AppProps) => {
  const dataSource = useMemo(
    () => dataSourceProp ?? createDataSource(),
    [dataSourceProp],
  );
  const config = useMemo<TableConfig>(() => ({ columns: instrumentColumns }), []);
  const [filterCount, setFilterCount] = useState(0);

  return (
    <PageLayout
      title={`Instruments${filterCount ? ` (${filterCount} filter${filterCount > 1 ? "s" : ""})` : ""}`}
      actions={
        <FilterButton
          dataSource={dataSource}
          onFilterCountChange={setFilterCount}
        />
      }
    >
      <div className="demoApp-tableContainer">
        <Table
          config={config}
          dataSource={dataSource}
          renderBufferSize={20}
        />
      </div>
    </PageLayout>
  );
};
