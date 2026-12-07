import { describe, expect, it } from "@rstest/core";
import { instrumentColumns, createInstruments } from "./mockData";

describe("createInstruments", () => {
  it("creates the requested number of rows, one value per column", () => {
    const rows = createInstruments(25);
    expect(rows).toHaveLength(25);
    for (const row of rows) expect(row).toHaveLength(instrumentColumns.length);
  });

  it("is deterministic, so stories and snapshots are stable", () => {
    expect(createInstruments(10)).toEqual(createInstruments(10));
  });

  it("has unique keys", () => {
    const keys = createInstruments(500).map((row) => row[0]);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
