import { supplierSlots } from "./cashflowAttribution";
import type { CashFlowData } from "./cashflowTypes";
import type { CollectedIncome, PaidExpense } from "./useCashFlowPayments";

/** One expected item in an agency's month, with the record that settled it if any. */
export interface DrillLine<T> {
  key: string;
  label: string;
  kind: string;
  amount: number;
  /** What marking it settled records. */
  settle: T;
  settledId: string | undefined;
}

/** The agency's expected income this month: retainers of its active clients, then its one-time income. */
export function incomeLines(
  agencyId: string,
  data: CashFlowData,
): Array<DrillLine<CollectedIncome>> {
  const retainers = activeClientsOf(agencyId, data)
    .filter((c) => Number(c.retainer || 0) > 0)
    .map((c) => ({
      key: `r-${c.id}`,
      label: c.name,
      kind: "רטיינר",
      amount: Number(c.retainer),
      settle: { clientId: c.id, amount: Number(c.retainer) },
      settledId: collectedId(data, c.id, Number(c.retainer)),
    }));
  const oneTime = data.oneTimeIncomes
    .map((o) => ({ o, c: data.clients.find((cl) => cl.id === o.client_id) }))
    .filter(
      ({ o, c }) =>
        o.payment_month === data.selectedMonth && c?.agency_id === agencyId,
    )
    .map(({ o, c }) => ({
      key: `o-${o.id}`,
      label: `${c?.name ?? ""} — ${o.product_name}`,
      kind: "חד-פעמי",
      amount: Number(o.amount),
      settle: { clientId: o.client_id, amount: Number(o.amount) },
      settledId: collectedId(data, o.client_id, Number(o.amount)),
    }));
  return [...retainers, ...oneTime];
}

/** The agency's expected expenses this month: its clients' fixed expenses, then its supplier slots. */
export function expenseLines(
  agencyId: string,
  data: CashFlowData,
): Array<DrillLine<PaidExpense>> {
  const fixed = activeClientsOf(agencyId, data)
    .filter((c) => Number(c.monthly_fixed_expense || 0) > 0)
    .map((c) => {
      const amount = Number(c.monthly_fixed_expense);
      return {
        key: `ex-${c.id}`,
        label: c.name,
        kind: "הוצאת לקוח קבועה",
        amount,
        settle: {
          expenseType: "client_fixed",
          expenseId: c.id,
          amount,
          name: c.name,
        },
        settledId: paidId(data, c.id, amount),
      };
    });
  const slots = data.suppliers.flatMap((s) =>
    supplierSlots(s)
      .filter((slot) => slot.agencyId === agencyId && slot.amount > 0)
      .map(({ slot, amount }) => ({
        key: `sp-${s.id}-${slot}`,
        label: s.name,
        kind: `תשלום ספק #${slot}`,
        amount,
        settle: {
          expenseType: "supplier_payment",
          expenseId: s.id,
          amount,
          name: s.name,
        },
        settledId: paidId(data, s.id, amount),
      })),
  );
  return [...fixed, ...slots];
}

/** The agency's active clients. */
function activeClientsOf(agencyId: string, data: CashFlowData) {
  return data.clients.filter(
    (c) => c.agency_id === agencyId && c.status === "active",
  );
}

/** The collected record matching the client and amount, if any. */
function collectedId(data: CashFlowData, clientId: string, amount: number) {
  return data.incomePayments.find(
    (p) => p.client_id === clientId && Number(p.amount) === amount,
  )?.id;
}

/** The paid record matching the expense and amount, if any. */
function paidId(data: CashFlowData, expenseId: string, amount: number) {
  return data.expensePayments.find(
    (p) => p.expense_id === expenseId && Number(p.amount) === amount,
  )?.id;
}
