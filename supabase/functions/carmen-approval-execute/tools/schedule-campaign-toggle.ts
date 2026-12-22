import { inputText, textOr } from "./input-text.ts";
import { recordOutcome, toolInput, type ApprovalRun } from "../run.ts";

/** Inserts the approved schedule into campaign_schedules instead of running FB/Google now. */
export async function scheduleCampaignToggle(
  run: ApprovalRun,
): Promise<Response> {
  const { supabase, row, approvedBy } = run;
  const inp = toolInput(run);
  const entityId = inputText(inp.entity_id);
  const entityType = inputText(inp.entity_type);
  const action = inputText(inp.action);
  if (
    entityId === undefined ||
    entityType === undefined ||
    action === undefined
  ) {
    return await recordOutcome(run, false, {
      error: "entity_id, entity_type and action required",
    });
  }
  const { data: schedRow, error: schedErr } = await supabase
    .from("campaign_schedules")
    .insert({
      tenant_id: row.tenant_id,
      client_id: textOr(inp.client_id, null),
      entity_id: entityId,
      entity_type: entityType,
      action: action,
      cron_expression: textOr(inp.cron_expression, null),
      run_at: textOr(inp.run_at, null),
      timezone: textOr(inp.timezone, "Asia/Jerusalem"),
      enabled: true,
      next_run_at: textOr(
        inp.next_run_at,
        textOr(inp.run_at, new Date(Date.now() + 60_000).toISOString()),
      ),
      approved_at: new Date().toISOString(),
      approved_by: approvedBy || row.requested_by,
      created_by: row.requested_by,
      notes: textOr(inp.notes, null),
    })
    .select("id")
    .single();
  const result = schedErr
    ? { error: schedErr.message }
    : { schedule_id: schedRow.id };
  return await recordOutcome(run, !schedErr, result);
}
