import { getDaysInMonth } from "date-fns";
import { byId, expenseAgency, supplierSlots } from "./cashflowAttribution";
import { parseMonth, UNASSIGNED } from "./cashflowFormat";
import type { BalancePoint, CashFlowData } from "./cashflowTypes";

/**
 * The month's running balance per day for one agency or "all". Actual money
 * lands on the day it was collected or paid (day 1 when unknown); expected
 * retainers and expenses land on day 1 and one-time income on day 15.
 */
export function buildBalanceChart(
  data: CashFlowData,
  chartAgency: string,
): Array<BalancePoint> {
  const clientById = byId(data.clients);
  const supplierById = byId(data.suppliers);
  const days = getDaysInMonth(parseMonth(data.selectedMonth));

  /** Whether money of this agency belongs on the chart. */
  function matchAgency(id: string | null) {
    return chartAgency === "all" || (id || UNASSIGNED) === chartAgency;
  }

  const actualDelta: Array<number> = Array(days + 1).fill(0);
  data.incomePayments.forEach((p) => {
    const c = clientById[p.client_id];
    if (!matchAgency(c?.agency_id || null)) {
      return;
    }
    const d = p.received_at ? new Date(p.received_at).getDate() : 1;
    actualDelta[Math.min(d, days)] += Number(p.amount || 0);
  });
  data.expensePayments.forEach((p) => {
    if (!matchAgency(expenseAgency(p, supplierById, clientById))) {
      return;
    }
    const d = p.paid_at ? new Date(p.paid_at).getDate() : 1;
    actualDelta[Math.min(d, days)] -= Number(p.amount || 0);
  });

  let expectedIncome = 0;
  let expectedExpense = 0;
  data.clients
    .filter((c) => c.status === "active" && matchAgency(c.agency_id))
    .forEach((c) => {
      expectedIncome += Number(c.retainer || 0);
      expectedExpense += Number(c.monthly_fixed_expense || 0);
    });
  data.suppliers.forEach((s) => {
    supplierSlots(s).forEach(({ amount, agencyId }) => {
      if (amount > 0 && matchAgency(agencyId)) {
        expectedExpense += amount;
      }
    });
  });
  let expectedOneTime = 0;
  data.oneTimeIncomes
    .filter((o) => o.payment_month === data.selectedMonth)
    .forEach((o) => {
      const c = clientById[o.client_id];
      if (matchAgency(c?.agency_id || null)) {
        expectedOneTime += Number(o.amount || 0);
      }
    });

  const expectedDelta: Array<number> = Array(days + 1).fill(0);
  expectedDelta[1] += expectedIncome - expectedExpense;
  expectedDelta[Math.min(15, days)] += expectedOneTime;

  let actualBal = 0;
  let expectedBal = 0;
  const rows: Array<BalancePoint> = [];
  for (let d = 1; d <= days; d++) {
    actualBal += actualDelta[d];
    expectedBal += expectedDelta[d];
    rows.push({ day: d, actual: actualBal, expected: expectedBal });
  }
  return rows;
}
