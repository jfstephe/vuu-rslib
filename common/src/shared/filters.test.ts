import { describe, expect, it } from "@rstest/core";
import { countFilterClauses, defaultFilterOperator } from "./filters";

describe("countFilterClauses", () => {
  it("counts none, one and several clauses", () => {
    expect(countFilterClauses(undefined)).toBe(0);
    expect(countFilterClauses({ column: "ric", op: "=", value: "VOD.L" })).toBe(1);
    expect(
      countFilterClauses({
        op: "and",
        filters: [
          { column: "ric", op: "=", value: "VOD.L" },
          { column: "price", op: ">=", value: 100 },
        ],
      }),
    ).toBe(2);
  });
});

describe("defaultFilterOperator", () => {
  it("uses = for strings and >= otherwise", () => {
    expect(defaultFilterOperator({ name: "ric", serverDataType: "string" })).toBe("=");
    expect(defaultFilterOperator({ name: "price", serverDataType: "double" })).toBe(">=");
  });
});
