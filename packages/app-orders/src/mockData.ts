import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";

export const orderColumns: ColumnDescriptor[] = [
  { name: "orderId", label: "Order Id", serverDataType: "string", width: 100 },
  { name: "side", label: "Side", serverDataType: "string", width: 70 },
  { name: "ric", label: "RIC", serverDataType: "string", width: 90 },
  { name: "ccy", label: "Ccy", serverDataType: "string", width: 60 },
  { name: "quantity", label: "Quantity", serverDataType: "int", width: 100 },
  {
    name: "price",
    label: "Price",
    serverDataType: "double",
    type: { name: "number", formatting: { decimals: 2 } },
    width: 100,
  },
  { name: "status", label: "Status", serverDataType: "string", width: 100 },
];

const rics = ["AAPL.OQ", "MSFT.OQ", "VOD.L", "BP.L", "SAP.DE", "7203.T"];
const ccys = ["USD", "USD", "GBP", "GBP", "EUR", "JPY"];
const statuses = ["NEW", "PARTIAL", "FILLED", "CANCELLED"];

/** Deterministic pseudo-random rows, so stories and screenshots are stable. */
export const createOrders = (count = 500) => {
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: count }, (_, i) => {
    const r = Math.floor(rand() * rics.length);
    return [
      `ORD-${String(i + 1).padStart(5, "0")}`,
      rand() > 0.5 ? "BUY" : "SELL",
      rics[r],
      ccys[r],
      Math.round(rand() * 100) * 100,
      Math.round(rand() * 50000) / 100,
      statuses[Math.floor(rand() * statuses.length)],
    ];
  });
};
