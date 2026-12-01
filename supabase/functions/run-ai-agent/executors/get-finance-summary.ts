import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { AgentRow } from "../database-contracts.ts";

type GetFinanceSummaryArgs = { month?: string };

/** Preserves the existing get_finance_summary executor and side-effect order. */
export async function executeGetFinanceSummary(
  args: GetFinanceSummaryArgs,
  context: ToolExecutionContext,
) {
  const input = getFinanceSummaryInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const month = input.month || new Date().toISOString().slice(0, 7);
  const startDate = `${month}-01`;
  const endDate = new Date(
    parseInt(month.split("-")[0]),
    parseInt(month.split("-")[1]),
    0,
  )
    .toISOString()
    .split("T")[0];
  const { data, error } = await supabase
    .from("finance")
    .select("amount, type")
    .in("tenant_id", accessibleTenantIds)
    .gte("date", startDate)
    .lte("date", endDate);
  if (error) {
    throw error;
  }
  const financeRows: Array<Pick<AgentRow<"finance">, "amount" | "type">> =
    data || [];
  const income = financeRows
    .filter((f) => f.type === "income")
    .reduce((s, f) => s + (f.amount || 0), 0);
  const expense = financeRows
    .filter((f) => f.type === "expense")
    .reduce((s, f) => s + (f.amount || 0), 0);
  return {
    month,
    income,
    expense,
    profit: income - expense,
    entries_count: data.length,
    note: "legacy finance table — prefer get_accounting_overview",
  };
}

/** Fields consumed by getFinanceSummary; parse once before executing the tool. */
const getFinanceSummaryInputSchema = toolInputObjectSchema.pipe(
  z.object({
    month: optionalToolTextSchema,
  }),
);
