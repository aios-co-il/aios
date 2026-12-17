import { requiredText, textOr } from "./input-text.ts";
import { toolInput, type ApprovalRun } from "../run.ts";

/** Records a paid expense. */
export async function recordExpensePayment(run: ApprovalRun): Promise<unknown> {
  const { supabase, row, approvedBy } = run;
  const inp = toolInput(run);
  const { data, error } = await supabase
    .from("expense_payments")
    .insert({
      tenant_id: row.tenant_id,
      expense_type: String(inp.expense_type),
      expense_id: requiredText(inp.expense_id, "expense_id"),
      expense_name: String(inp.expense_name),
      amount: Number(inp.amount),
      payment_month: String(inp.payment_month),
      notes: textOr(inp.notes, null),
      paid_by: approvedBy || row.requested_by,
      paid_at: new Date().toISOString(),
    })
    .select("id, expense_type, expense_name, amount, payment_month")
    .single();
  if (error) {
    throw error;
  }
  return { payment_id: data.id, ...data };
}

/** Deletes the tenant's expense payment. */
export async function deleteExpensePayment(run: ApprovalRun): Promise<unknown> {
  const inp = toolInput(run);
  const { error } = await run.supabase
    .from("expense_payments")
    .delete()
    .eq("id", inp.payment_id)
    .eq("tenant_id", run.row.tenant_id);
  if (error) {
    throw error;
  }
  return { deleted: inp.payment_id };
}
