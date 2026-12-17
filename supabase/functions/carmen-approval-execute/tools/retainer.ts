import type { TablesInsert } from "../../_shared/database.types.ts";
import { requiredText, inputText } from "./input-text.ts";
import { toolInput, type ApprovalRun } from "../run.ts";

/** Upserts the client's retainer, monthly budget or notes for this tenant. */
export async function updateClientRetainer(run: ApprovalRun): Promise<unknown> {
  const inp = toolInput(run);
  if (inp.retainer == null && inp.monthly_budget == null && !inp.notes) {
    throw new Error("retainer / monthly_budget / notes required");
  }
  const payload: TablesInsert<"client_tenant_financial_data"> = {
    client_id: requiredText(inp.client_id, "client_id"),
    tenant_id: run.row.tenant_id,
    updated_at: new Date().toISOString(),
  };
  if (inp.retainer != null) {
    payload.retainer = Number(inp.retainer);
  }
  if (inp.monthly_budget != null) {
    payload.monthly_budget = Number(inp.monthly_budget);
  }
  if (inp.notes != null) {
    payload.notes = inputText(inp.notes);
  }
  const { data, error } = await run.supabase
    .from("client_tenant_financial_data")
    .upsert(payload, { onConflict: "client_id,tenant_id" })
    .select("client_id, retainer, monthly_budget, notes")
    .single();
  if (error) {
    throw error;
  }
  return { updated: true, ...data };
}
