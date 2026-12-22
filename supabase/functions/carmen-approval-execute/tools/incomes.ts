import { requiredText, textOr } from "./input-text.ts";
import { toolInput, type ApprovalRun } from "../run.ts";

/** Adds a one-time income for the client. */
export async function createOneTimeIncome(run: ApprovalRun): Promise<unknown> {
  const { supabase, row, approvedBy } = run;
  const inp = toolInput(run);
  const { data, error } = await supabase
    .from("one_time_incomes")
    .insert({
      tenant_id: row.tenant_id,
      client_id: requiredText(inp.client_id, "client_id"),
      product_name: String(inp.product_name),
      amount: Number(inp.amount),
      payment_month: String(inp.payment_month),
      notes: textOr(inp.notes, null),
      created_by: approvedBy || row.requested_by,
    })
    .select("id, product_name, amount, payment_month")
    .single();
  if (error) {
    throw error;
  }
  return { income_id: data.id, ...data };
}

/** Deletes the tenant's one-time income. */
export async function deleteOneTimeIncome(run: ApprovalRun): Promise<unknown> {
  const inp = toolInput(run);
  const { error } = await run.supabase
    .from("one_time_incomes")
    .delete()
    .eq("id", inp.income_id)
    .eq("tenant_id", run.row.tenant_id);
  if (error) {
    throw error;
  }
  return { deleted: inp.income_id };
}

/** Records a received payment from the client. */
export async function recordIncomePayment(run: ApprovalRun): Promise<unknown> {
  const { supabase, row, approvedBy } = run;
  const inp = toolInput(run);
  const { data: client } = await supabase
    .from("clients")
    .select("name")
    .eq("id", requiredText(inp.client_id, "client_id"))
    .maybeSingle();
  const { data, error } = await supabase
    .from("income_payments")
    .insert({
      tenant_id: row.tenant_id,
      client_id: requiredText(inp.client_id, "client_id"),
      client_name: client?.name || textOr(inp.client_name, "unknown"),
      amount: Number(inp.amount),
      payment_month: String(inp.payment_month),
      notes: textOr(inp.notes, null),
      received_by: approvedBy || row.requested_by,
      received_at: new Date().toISOString(),
    })
    .select("id, amount, payment_month, client_name")
    .single();
  if (error) {
    throw error;
  }
  return { payment_id: data.id, ...data };
}

/** Deletes the tenant's income payment. */
export async function deleteIncomePayment(run: ApprovalRun): Promise<unknown> {
  const inp = toolInput(run);
  const { error } = await run.supabase
    .from("income_payments")
    .delete()
    .eq("id", inp.payment_id)
    .eq("tenant_id", run.row.tenant_id);
  if (error) {
    throw error;
  }
  return { deleted: inp.payment_id };
}
