/**
 * The rows behind a Claude meeting-summary request (aios#1769): the owner's conversation that
 * logs the summary thread's answers, and the carmen_project_requests row that holds the job.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { ProjectRoute } from "../project-routes/route.ts";
import type { MeetingSummaryJob } from "../meeting-summary-prompts.ts";

/** The title of the conversation that logs the summary thread's answers. */
export const SUMMARY_CONVERSATION_TITLE = "סיכומי פגישות · Claude";

/** How long a request waits for the thread before the platform model writes the summary. */
export const SUMMARY_ANSWER_WINDOW_MS = 30 * 60_000;

/**
 * The route owner's summary-log conversation, created on first use. Select-then-insert: the
 * table has no unique key on title, and a rare duplicate only splits the log in two.
 */
export async function summaryConversation(
  sb: DbClient,
  route: ProjectRoute,
): Promise<string> {
  const { data: existing, error } = await sb
    .from("ai_conversations")
    .select("id")
    .eq("tenant_id", route.tenant_id)
    .eq("user_id", route.owner_user_id)
    .eq("title", SUMMARY_CONVERSATION_TITLE)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`summary conversation lookup: ${error.message}`);
  }
  if (existing) {
    return existing.id;
  }
  const { data: created, error: insertError } = await sb
    .from("ai_conversations")
    .insert({
      tenant_id: route.tenant_id,
      user_id: route.owner_user_id,
      title: SUMMARY_CONVERSATION_TITLE,
    })
    .select("id")
    .single();
  if (insertError) {
    throw new Error(`summary conversation create: ${insertError.message}`);
  }
  return created.id;
}

/** Whether this recording already waits on an unanswered request from the last 30 minutes. */
export async function hasOpenSummaryRequest(
  sb: DbClient,
  args: { tenantId: string; recordingId: string },
  now = Date.now(),
): Promise<boolean> {
  const { data, error } = await sb
    .from("carmen_project_requests")
    .select("id")
    .eq("tenant_id", args.tenantId)
    .eq("kind", "meeting_summary")
    .eq("summary_job->>recording_id", args.recordingId)
    .neq("status", "failed")
    .is("last_reply_at", null)
    .is("fallback_at", null)
    .gte("created_at", new Date(now - SUMMARY_ANSWER_WINDOW_MS).toISOString())
    .limit(1);
  if (error) {
    throw new Error(`open summary request lookup: ${error.message}`);
  }
  return (data ?? []).length > 0;
}

/** Records the request before it is sent, so an answer never arrives for an unknown one. */
export async function recordSummaryRequest(
  sb: DbClient,
  route: ProjectRoute,
  conversationId: string,
  job: MeetingSummaryJob,
): Promise<string> {
  const { data, error } = await sb
    .from("carmen_project_requests")
    .insert({
      tenant_id: route.tenant_id,
      route_id: route.id,
      user_id: route.owner_user_id,
      conversation_id: conversationId,
      channel: "app",
      kind: "meeting_summary",
      // meetingSummaryJobFromMetadata reads the job back only with this purpose.
      summary_job: { purpose: "meeting_summary", ...job },
    })
    .select("id")
    .single();
  if (error) {
    throw new Error(`record summary request: ${error.message}`);
  }
  return data.id;
}
