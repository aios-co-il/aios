import type {
  CashFlowClient,
  CashFlowSupplier,
  ExpensePayment,
} from "./cashflowTypes";

/** One of a supplier's three payment slots. */
export interface SupplierSlot {
  slot: 1 | 2 | 3;
  amount: number;
  agencyId: string | null;
}

/** A supplier's three payment slots, in order, with amount 0 where unset. */
export function supplierSlots(s: CashFlowSupplier): Array<SupplierSlot> {
  return [
    {
      slot: 1,
      amount: Number(s.payment_1 || 0),
      agencyId: s.agency_id_1 || null,
    },
    {
      slot: 2,
      amount: Number(s.payment_2 || 0),
      agencyId: s.agency_id_2 || null,
    },
    {
      slot: 3,
      amount: Number(s.payment_3 || 0),
      agencyId: s.agency_id_3 || null,
    },
  ];
}

/**
 * The agency an expense payment belongs to. A supplier payment goes to the
 * slot whose amount matches it, else to the supplier's first slot; a client
 * expense goes to the client's agency.
 */
export function expenseAgency(
  p: ExpensePayment,
  supplierById: Record<string, CashFlowSupplier | undefined>,
  clientById: Record<string, CashFlowClient | undefined>,
): string | null {
  if (p.expense_type === "supplier_payment" || p.expense_type === "supplier") {
    const s = supplierById[p.expense_id];
    if (!s) {
      return null;
    }
    const match = supplierSlots(s).find(
      (slot) => slot.amount === Number(p.amount),
    );
    return match ? match.agencyId : s.agency_id_1;
  }
  return clientById[p.expense_id]?.agency_id || null;
}

/** Records keyed by id. */
export function byId<T extends { id: string }>(
  rows: Array<T>,
): Record<string, T | undefined> {
  return Object.fromEntries(rows.map((row) => [row.id, row]));
}
