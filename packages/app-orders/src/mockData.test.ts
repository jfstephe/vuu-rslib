import { describe, expect, it } from "@rstest/core";
import { orderColumns, createOrders } from "./mockData";

describe("createOrders", () => {
  it("creates the requested number of rows, one value per column", () => {
    const rows = createOrders(25);
    expect(rows).toHaveLength(25);
    for (const row of rows) expect(row).toHaveLength(orderColumns.length);
  });

  it("is deterministic, so stories and snapshots are stable", () => {
    expect(createOrders(10)).toEqual(createOrders(10));
  });

  it("has unique keys", () => {
    const keys = createOrders(500).map((row) => row[0]);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
