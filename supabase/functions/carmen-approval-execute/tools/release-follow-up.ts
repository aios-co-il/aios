import type { DbClient } from "../../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import {
  type ApprovalRun,
  recordAttempt,
  refuseInput,
  toolInput,
} from "../run.ts";

/** Postgres error code for a unique-index conflict. */
const UNIQUE_VIOLATION = "23505";

const RESTARTED = "הליד התחיל את הרצף מחדש, והפולואפ הזה כבר לא רלוונטי";

/**
 * Lets a follow-up that automation-delay-worker held for approval go on. The
 * worker picks the run up within a minute and checks again that the automation
 * is on, the lead kept its status and did not reply, before anything is sent.
 */
export async function releaseFollowUp(run: ApprovalRun): Promise<Response> {
  const runId = asUuidOrNull(toolInput(run).delayed_run_id);
  if (!runId) {
    return await refuseInput(run, "delayed_run_id required");
  }
  return await recordAttempt(run, async () => {
    if (await waitedAgainSince(run.supabase, run.row.tenant_id, runId)) {
      throw new Error(RESTARTED);
    }
    const now = new Date().toISOString();
    const { data, error } = await run.supabase
      .from("automation_delayed_runs")
      .update({ status: "waiting", resume_at: now, approved_at: now })
      .eq("id", runId)
      .eq("tenant_id", run.row.tenant_id)
      .eq("status", "awaiting_approval")
      .select("id");
    if (error?.code === UNIQUE_VIOLATION) {
      throw new Error(RESTARTED);
    }
    if (error) {
      throw error;
    }
    if (data.length === 0) {
      throw new Error("הפולואפ כבר לא ממתין לאישור");
    }
    return { released: true, delayed_run_id: runId };
  });
}

/**
 * Whether the same lead reached the same delay step again after this run was
 * stored. The newer wait replaces it, also once that one has ended.
 */
async function waitedAgainSince(
  db: DbClient,
  tenantId: string,
  runId: string,
): Promise<boolean> {
  const { data: held, error } = await db
    .from("automation_delayed_runs")
    .select("automation_id, delay_step_id, entity_id, created_at")
    .eq("id", runId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!held?.entity_id) {
    return false;
  }
  const { data: newer, error: newerError } = await db
    .from("automation_delayed_runs")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("automation_id", held.automation_id)
    .eq("delay_step_id", held.delay_step_id)
    .eq("entity_id", held.entity_id)
    .gt("created_at", held.created_at)
    .limit(1);
  if (newerError) {
    throw newerError;
  }
  return newer.length > 0;
}
