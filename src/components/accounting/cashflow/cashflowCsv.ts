import type { AgencyRow, CashFlowTotals } from "./cashflowTypes";

/** The CSV columns, in Hebrew. */
const HEADERS = [
  "סוכנות",
  "הכנסות צפויות",
  "הכנסות בפועל",
  "הוצאות צפויות",
  "הוצאות בפועל",
  "תזרים צפוי",
  "תזרים בפועל",
  "פער",
];

/** Each agency's money and nets, then the totals, as CSV lines. */
export function cashflowCsv(
  rows: Array<AgencyRow>,
  totals: CashFlowTotals,
): string {
  const lines = [HEADERS.join(",")];
  rows.forEach((r) => lines.push(csvLine(r.name, r)));
  lines.push(csvLine("סה״כ", totals));
  return lines.join("\n");
}

/** One CSV line: name, the four amounts, expected and actual net, and the gap. */
function csvLine(name: string, m: CashFlowTotals): string {
  const netE = m.expectedIncome - m.expectedExpense;
  const netA = m.actualIncome - m.actualExpense;
  return [
    name,
    m.expectedIncome,
    m.actualIncome,
    m.expectedExpense,
    m.actualExpense,
    netE,
    netA,
    netA - netE,
  ].join(",");
}

/** Downloads the month's CSV with a BOM so Excel reads the Hebrew. */
export function downloadCashflowCsv(csv: string, selectedMonth: string) {
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cashflow_${selectedMonth}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
