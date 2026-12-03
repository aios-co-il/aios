import type { ToolExecutionContext } from "../tool-context.ts";

type CreateFinanceEntryArgs = {
  client_id?: string;
  amount: number;
  type: "income" | "expense";
  description: string;
  date?: string;
};

/** Keeps legacy creation disabled until AIO-703 repairs its database contract. */
export async function executeCreateFinanceEntry(
  args: CreateFinanceEntryArgs,
  context: ToolExecutionContext,
) {
  void args;
  void context;
  throw new Error(
    "create_finance_entry is unavailable: it cannot create finance entries (finance needs agency_id and has no description column). Tell the user to add the entry in the app.",
  );
}
