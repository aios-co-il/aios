import type { Tables } from "@/integrations/supabase/types";

/** An agency the cash flow groups money by. */
export type CashFlowAgency = Pick<Tables<"agencies">, "id" | "name">;

/** A client's monthly retainer and fixed expense. */
export type CashFlowClient = Pick<
  Tables<"clients">,
  "id" | "name" | "agency_id" | "retainer" | "monthly_fixed_expense" | "status"
>;

/** A supplier's three monthly payment slots, each with its agency. */
export type CashFlowSupplier = Pick<
  Tables<"suppliers">,
  | "id"
  | "name"
  | "payment_1"
  | "agency_id_1"
  | "payment_2"
  | "agency_id_2"
  | "payment_3"
  | "agency_id_3"
>;

/** A one-time income expected in a given month. */
export type OneTimeIncome = Pick<
  Tables<"one_time_incomes">,
  "id" | "client_id" | "product_name" | "amount" | "payment_month" | "is_paid"
>;

/** Money collected from a client in the month. */
export type IncomePayment = Pick<
  Tables<"income_payments">,
  "id" | "client_id" | "amount" | "payment_month" | "received_at"
>;

/** Money paid to a supplier or for a client's fixed expense in the month. */
export type ExpensePayment = Pick<
  Tables<"expense_payments">,
  "id" | "expense_type" | "expense_id" | "amount" | "payment_month" | "paid_at"
>;

/** Everything the cash flow of one month and its forecast is computed from. */
export interface CashFlowData {
  selectedMonth: string;
  agencies: Array<CashFlowAgency>;
  clients: Array<CashFlowClient>;
  suppliers: Array<CashFlowSupplier>;
  oneTimeIncomes: Array<OneTimeIncome>;
  incomePayments: Array<IncomePayment>;
  expensePayments: Array<ExpensePayment>;
}

/** One agency's expected and actual money in the month. */
export interface AgencyRow {
  id: string;
  name: string;
  expectedIncome: number;
  actualIncome: number;
  expectedExpense: number;
  actualExpense: number;
}

/** Expected and actual money of all agencies together. */
export type CashFlowTotals = Omit<AgencyRow, "id" | "name">;

/** One forecast month: each agency's expected income and expense. */
export interface ForecastMonth {
  month: string;
  perAgency: Record<string, { income: number; expense: number; name: string }>;
}

/** The running balance at the end of one day of the month. */
export interface BalancePoint {
  day: number;
  actual: number;
  expected: number;
}
