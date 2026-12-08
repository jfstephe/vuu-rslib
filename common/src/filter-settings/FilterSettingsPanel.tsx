import { Button, FormField, FormFieldLabel } from "@salt-ds/core";
import {
  FilterContainer,
  FilterContainerColumnFilter,
  type FilterContainerProps,
} from "@vuu-ui/vuu-filters";
import type { FilterContainerFilter } from "@vuu-ui/vuu-filter-types";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { useHideContextPanel } from "@vuu-ui/vuu-ui-controls";
import { useCallback, useState } from "react";

import "./FilterSettingsPanel.css";

const classBase = "demoFilterSettingsPanel";

/** Props for {@link FilterSettingsPanel}. @public */
export interface FilterSettingsPanelProps {
  /** One filter control is rendered per column. */
  columns: ColumnDescriptor[];
  /** The filter currently applied, shown in the controls. */
  filter?: FilterContainerFilter;
  /** Called whenever the combined filter changes. */
  onFilterApplied: (filter: FilterContainerFilter) => void;
  /** Called when every control has been cleared. */
  onFilterCleared: () => void;
}

const operatorFor = (column: ColumnDescriptor) =>
  column.serverDataType === "string" ? "=" : ">=";

/**
 * Grid filter settings, designed to be shown in the PageLayout context panel.
 * Each column gets a vuu ColumnFilter; vuu's FilterContainer aggregates the
 * clauses into a single filter.
 *
 * @public
 */
export const FilterSettingsPanel = ({
  columns,
  filter: filterProp,
  onFilterApplied,
  onFilterCleared,
}: FilterSettingsPanelProps) => {
  // remount the container on clear, so every control resets
  const [key, setKey] = useState(0);
  const [filter, setFilter] = useState(filterProp);
  const hideContextPanel = useHideContextPanel();

  const handleFilterApplied = useCallback<
    NonNullable<FilterContainerProps["onFilterApplied"]>
  >(
    (f) => {
      setFilter(f);
      onFilterApplied(f);
    },
    [onFilterApplied],
  );

  const handleFilterCleared = useCallback(() => {
    setFilter(undefined);
    onFilterCleared();
  }, [onFilterCleared]);

  const clearAll = () => {
    handleFilterCleared();
    setKey((k) => k + 1);
  };

  return (
    <div className={classBase}>
      <FilterContainer
        className={`${classBase}-filters`}
        filter={filter}
        key={key}
        onFilterApplied={handleFilterApplied}
        onFilterCleared={handleFilterCleared}
      >
        {columns.map((column) => (
          <FormField key={column.name}>
            <FormFieldLabel>
              {column.label ?? column.name} ({operatorFor(column)})
            </FormFieldLabel>
            <FilterContainerColumnFilter
              column={column}
              operator={operatorFor(column)}
            />
          </FormField>
        ))}
      </FilterContainer>
      <div className={`${classBase}-buttons`}>
        <Button onClick={clearAll} sentiment="neutral" appearance="bordered">
          Clear all
        </Button>
        <Button onClick={hideContextPanel} sentiment="accented">
          Done
        </Button>
      </div>
    </div>
  );
};
