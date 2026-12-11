import { byId, expenseAgency, supplierSlots } from "./cashflowAttribution";
import { agencyName, UNASSIGNED } from "./cashflowFormat";
import type {
  AgencyRow,
  CashFlowData,
  CashFlowTotals,
  ForecastMonth,
} from "./cashflowTypes";

/**
 * Each agency's expected money (active retainers and fixed expenses, the
 * month's one-time income, supplier slots) and actual money (collected and
 * paid), highest expected income first.
 */
export function buildAgencyRows(data: CashFlowData): Array<AgencyRow> {
  const clientById = byId(data.clients);
  const agencyById = byId(data.agencies);
  const map: Record<string, AgencyRow> = {};

  /** The agency's row, created empty on first use. */
  function ensure(id: string | null): AgencyRow {
    const key = id || UNASSIGNED;
    if (!map[key]) {
      map[key] = {
        id: key,
        name: agencyName(id, agencyById),
        expectedIncome: 0,
        actualIncome: 0,
        expectedExpense: 0,
        actualExpense: 0,
      };
    }
    return map[key];
  }

  const activeClients = data.clients.filter((c) => c.status === "active");
  activeClients.forEach((c) => {
    ensure(c.agency_id).expectedIncome += Number(c.retainer || 0);
  });
  data.oneTimeIncomes
    .filter((o) => o.payment_month === data.selectedMonth)
    .forEach((o) => {
      const c = clientById[o.client_id];
      ensure(c?.agency_id || null).expectedIncome += Number(o.amount || 0);
    });
  activeClients.forEach((c) => {
    ensure(c.agency_id).expectedExpense += Number(c.monthly_fixed_expense || 0);
  });
  data.suppliers.forEach((s) => {
    supplierSlots(s).forEach(({ amount, agencyId }) => {
      if (amount > 0) {
        ensure(agencyId).expectedExpense += amount;
      }
    });
  });

  data.incomePayments.forEach((p) => {
    const c = clientById[p.client_id];
    ensure(c?.agency_id || null).actualIncome += Number(p.amount || 0);
  });
  const supplierById = byId(data.suppliers);
  data.expensePayments.forEach((p) => {
    ensure(expenseAgency(p, supplierById, clientById)).actualExpense += Number(
      p.amount || 0,
    );
  });

  return Object.values(map).sort((a, b) => b.expectedIncome - a.expectedIncome);
}

/** All agencies' money added together. */
export function sumTotals(rows: Array<AgencyRow>): CashFlowTotals {
  return rows.reduce(
    (acc, r) => ({
      expectedIncome: acc.expectedIncome + r.expectedIncome,
      actualIncome: acc.actualIncome + r.actualIncome,
      expectedExpense: acc.expectedExpense + r.expectedExpense,
      actualExpense: acc.actualExpense + r.actualExpense,
    }),
    {
      expectedIncome: 0,
      actualIncome: 0,
      expectedExpense: 0,
      actualExpense: 0,
    },
  );
}

/** Each forecast month's expected income and expense per agency. */
export function buildForecast(
  data: CashFlowData,
  months: Array<string>,
): Array<ForecastMonth> {
  const clientById = byId(data.clients);
  const agencyById = byId(data.agencies);
  return months.map((mk) => {
    const perAgency: ForecastMonth["perAgency"] = {};

    /** The agency's forecast, created empty on first use. */
    function ensure(id: string | null) {
      const key = id || UNASSIGNED;
      if (!perAgency[key]) {
        perAgency[key] = {
          income: 0,
          expense: 0,
          name: agencyName(id, agencyById),
        };
      }
      return perAgency[key];
    }

    data.clients
      .filter((c) => c.status === "active")
      .forEach((c) => {
        const e = ensure(c.agency_id);
        e.income += Number(c.retainer || 0);
        e.expense += Number(c.monthly_fixed_expense || 0);
      });
    data.suppliers.forEach((s) => {
      supplierSlots(s).forEach(({ amount, agencyId }) => {
        if (amount > 0) {
          ensure(agencyId).expense += amount;
        }
      });
    });
    data.oneTimeIncomes
      .filter((o) => o.payment_month === mk)
      .forEach((o) => {
        const c = clientById[o.client_id];
        ensure(c?.agency_id || null).income += Number(o.amount || 0);
      });
    return { month: mk, perAgency };
  });
}
