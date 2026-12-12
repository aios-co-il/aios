/* eslint-disable @typescript-eslint/no-explicit-any -- client rows come untyped from several lists */
import { format, startOfMonth } from "date-fns";
import type { ClientExpense } from "./types";

/**
 * The month's expenses plus a synthetic SEO ₪850 expense for SEO clients
 * without a finance row in the selected month. Mirrors the logic in
 * AccountingIntegrations so the dialog shows the recurring SEO expense even
 * when no finance row exists yet.
 */
export function withSeoExpense(
  client: any,
  clientFinanceExpenses: Array<ClientExpense>,
  financeExpenseMonth: string | undefined,
): Array<ClientExpense> {
  const monthForLabel =
    financeExpenseMonth || format(startOfMonth(new Date()), "yyyy-MM");
  const isSeo =
    !!client?.is_seo_client ||
    (Array.isArray(client?.services) && client.services.includes("seo"));
  const hasSeoRow = (clientFinanceExpenses || []).some(
    (e: any) => (e.category || "").toUpperCase() === "SEO",
  );
  if (!isSeo || hasSeoRow) {
    return clientFinanceExpenses;
  }
  return [
    ...clientFinanceExpenses,
    {
      id: `auto-seo-${client?.id}-${monthForLabel}`,
      amount: 850,
      category: "SEO",
      notes: "הוצאת SEO חודשית (אוטומטי)",
      date: `${monthForLabel}-01`,
      _auto: true,
    },
  ];
}
