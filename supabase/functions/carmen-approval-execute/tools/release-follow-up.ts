import { asUuidOrNull } from "../../_shared/uuid.ts";
import {
  type ApprovalRun,
  recordAttempt,
  refuseInput,
  toolInput,
} from "../run.ts";

/** Postgres error code for a unique-index conflict. */
const UNIQUE_VIOLATION = "23505";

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
    const now = new Date().toISOString();
    const { data, error } = await run.supabase
      .from("automation_delayed_runs")
      .update({ status: "waiting", resume_at: now, approved_at: now })
      .eq("id", runId)
      .eq("tenant_id", run.row.tenant_id)
      .eq("status", "awaiting_approval")
      .select("id");
    if (error?.code === UNIQUE_VIOLATION) {
      throw new Error("הליד התחיל את הרצף מחדש, והפולואפ הזה כבר לא רלוונטי");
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
