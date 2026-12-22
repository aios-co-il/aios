/** Finds and claims the oldest meeting-summary request the summary thread left unanswered (aios#1769). */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { SUMMARY_ANSWER_WINDOW_MS } from "../_shared/meeting-summary/claude-request.ts";

/** Requests older than this are left alone: their recording was summarized some other way or abandoned. */
const OLDEST_FALLBACK_MS = 24 * 60 * 60_000;

/** A claimed request: its org and the summary job it saves to. */
export type OverdueRequest = {
  id: string;
  tenant_id: string;
  created_at: string;
  summary_job: unknown;
};

/** Claims one overdue request by setting fallback_at; null when none is due or another run won it. */
export async function claimOverdueRequest(
  sb: DbClient,
  now = Date.now(),
): Promise<OverdueRequest | null> {
  const { data: due, error } = await sb
    .from("carmen_project_requests")
    .select("id, tenant_id")
    .eq("kind", "meeting_summary")
    // A failed hand-off was already reported to its caller, so it is not overdue.
    .neq("status", "failed")
    .is("last_reply_at", null)
    .is("fallback_at", null)
    .lt("created_at", new Date(now - SUMMARY_ANSWER_WINDOW_MS).toISOString())
    .gt("created_at", new Date(now - OLDEST_FALLBACK_MS).toISOString())
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`overdue summary lookup: ${error.message}`);
  }
  if (!due) {
    return null;
  }
  // The fallback_at filter makes the claim a lease: a concurrent run updates no row.
  const { data: claimed, error: claimError } = await sb
    .from("carmen_project_requests")
    .update({ fallback_at: new Date(now).toISOString() })
    .eq("tenant_id", due.tenant_id)
    .eq("id", due.id)
    .is("fallback_at", null)
    .select("id, tenant_id, created_at, summary_job")
    .maybeSingle();
  if (claimError) {
    throw new Error(`overdue summary claim: ${claimError.message}`);
  }
  return claimed;
}
