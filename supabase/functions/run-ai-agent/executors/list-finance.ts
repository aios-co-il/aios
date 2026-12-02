import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import { financeEntries } from "../tool-contracts-crm.ts";
import { Constants } from "../../_shared/database.types.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type FinanceListRow = Pick<
  import("../../_shared/database.types.ts").Tables<"finance">,
  "id" | "amount" | "type" | "notes" | "date" | "client_id"
> & { clients: { name: string } | null };

type ListFinanceArgs = {
  client_id?: string;
  type?: "income" | "expense";
  limit?: number;
};

/** Preserves the existing list_finance executor and side-effect order. */
export async function executeListFinance(
  args: ListFinanceArgs,
  context: ToolExecutionContext,
) {
  const input = listFinanceInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  let query = supabase
    .from("finance")
    .select("id, amount, type, notes, date, client_id, clients(name)")
    .in("tenant_id", accessibleTenantIds)
    .order("date", { ascending: false })
    .limit(input.limit ?? 20);
  if (args.client_id) {
    query = query.eq("client_id", args.client_id);
  }
  const filterValue = input.type;
  if (filterValue) {
    query = query.eq("type", filterValue);
  }
  const { data, error } = await query.returns<Array<FinanceListRow>>();
  if (error) {
    throw error;
  }
  return {
    count: data.length,
    entries: financeEntries(data),
    note: "legacy finance table — prefer get_accounting_overview",
  };
}

/** Fields consumed by listFinance; parse once before executing the tool. */
const listFinanceInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
    type: z.preprocess(
      (value) => value || undefined,
      z.enum(Constants.public.Enums.finance_type).optional(),
    ),
  }),
);
