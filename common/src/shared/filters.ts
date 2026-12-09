import type { FilterContainerFilter } from "@vuu-ui/vuu-filter-types";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";

/**
 * The number of column clauses in a filter from vuu's FilterContainer:
 * 0 for none, 1 for a single clause, n for an `and` of n clauses.
 * @public
 */
export const countFilterClauses = (filter?: FilterContainerFilter): number =>
  filter === undefined ? 0 : "filters" in filter ? filter.filters.length : 1;

/**
 * The operator a column filter uses: `=` for strings, `>=` for numbers.
 * @public
 */
export const defaultFilterOperator = (column: ColumnDescriptor): "=" | ">=" =>
  column.serverDataType === "string" ? "=" : ">=";
