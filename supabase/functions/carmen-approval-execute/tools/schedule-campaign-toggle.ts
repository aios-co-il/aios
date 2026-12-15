import { recordOutcome, toolInput, type ApprovalRun } from "../run.ts";

/** Inserts the approved schedule into campaign_schedules instead of running FB/Google now. */
export async function scheduleCampaignToggle(
  run: ApprovalRun,
): Promise<Response> {
  const { supabase, row, approvedBy } = run;
  const inp = toolInput(run);
  const { data: schedRow, error: schedErr } = await supabase
    .from("campaign_schedules")
    .insert({
      tenant_id: row.tenant_id,
      client_id: inp.client_id || null,
      entity_id: inp.entity_id,
      entity_type: inp.entity_type,
      action: inp.action,
      cron_expression: inp.cron_expression || null,
      run_at: inp.run_at || null,
      timezone: inp.timezone || "Asia/Jerusalem",
      enabled: true,
      next_run_at:
        inp.next_run_at ||
        inp.run_at ||
        new Date(Date.now() + 60_000).toISOString(),
      approved_at: new Date().toISOString(),
      approved_by: approvedBy || row.requested_by,
      created_by: row.requested_by,
      notes: inp.notes || null,
    })
    .select("id")
    .single();
  const result = schedErr
    ? { error: schedErr.message }
    : { schedule_id: schedRow.id };
  return await recordOutcome(run, !schedErr, result);
}
