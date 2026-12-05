import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";

export const instrumentColumns: ColumnDescriptor[] = [
  { name: "ric", label: "RIC", serverDataType: "string", width: 100 },
  {
    name: "description",
    label: "Description",
    serverDataType: "string",
    width: 200,
  },
  { name: "currency", label: "Currency", serverDataType: "string", width: 80 },
  { name: "exchange", label: "Exchange", serverDataType: "string", width: 90 },
  { name: "lotSize", label: "Lot size", serverDataType: "int", width: 90 },
  {
    name: "lastPrice",
    label: "Last",
    serverDataType: "double",
    type: { name: "number", formatting: { decimals: 2 } },
    width: 100,
  },
];

const exchanges: [string, string, string][] = [
  ["OQ", "XNAS", "USD"],
  ["N", "XNYS", "USD"],
  ["L", "XLON", "GBP"],
  ["DE", "XETR", "EUR"],
  ["PA", "XPAR", "EUR"],
  ["T", "XTKS", "JPY"],
];
const names = ["Alpha", "Beta", "Gamma", "Delta", "Omega", "Nova", "Vertex"];
const kinds = ["Holdings", "Industries", "Energy", "Bank", "Systems"];

export const createInstruments = (count = 300) => {
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: count }, (_, i) => {
    const [suffix, exchange, currency] =
      exchanges[Math.floor(rand() * exchanges.length)];
    const name = `${names[i % names.length]} ${kinds[Math.floor(rand() * kinds.length)]}`;
    return [
      `${name.slice(0, 3).toUpperCase()}${i}.${suffix}`,
      name,
      currency,
      exchange,
      [1, 10, 100, 1000][Math.floor(rand() * 4)],
      Math.round(rand() * 100000) / 100,
    ];
  });
};
