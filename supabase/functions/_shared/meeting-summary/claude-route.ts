/**
 * Hands a meeting summary to the org's summary project thread (aios#1769), so Claude writes it
 * without a paid model API. The request is a carmen_project_requests row of kind
 * 'meeting_summary' holding the summary job; the thread's claude_project_reply saves the
 * summary (carmen-project-reply). An org with a summary thread never pays a model for a
 * summary: a failed hand-off is thread_failed, and meeting-summary-sweep only marks a request
 * left unanswered for 30 minutes.
 */
import type { DbClient } from "../supabase-clients.ts";
import { continuesSessions } from "../agent-channel/claude-session.ts";
import {
  PROJECT_ROUTE_COLUMNS,
  type ProjectRoute,
  SESSION_REFUSED,
} from "../project-routes/route.ts";
import { projectRefOf } from "../project-routes/prompt.ts";
import { deliverToLiveSession } from "../project-routes/deliver.ts";
import { parkRequest } from "../project-routes/refused.ts";
import type { ProjectSend } from "../project-routes/send.ts";
import type { SummaryDispatch } from "../meeting-summary-cursor.ts";
import type { MeetingSummaryJob } from "../meeting-summary-prompts.ts";
import { buildClaudeSummaryPrompt } from "./claude-prompt.ts";
import {
  hasOpenSummaryRequest,
  recordSummaryRequest,
  summaryConversation,
} from "./claude-request.ts";

/** One recording's summary, as the pipeline and the summarize button pass it. */
export type ClaudeSummaryArgs = {
  tenantId: string;
  recordingId: string;
  recordingInfo: string;
  focusPrompt?: string;
  job: MeetingSummaryJob;
  /** A person asked again; automatic ingest sends once per open request. */
  manual?: boolean;
};

/** Sends the summary request to the org's summary thread; not_configured when it has none. */
export async function dispatchMeetingSummaryToClaude(
  sb: DbClient,
  args: ClaudeSummaryArgs,
  env: Record<string, string | undefined> = Deno.env.toObject(),
): Promise<SummaryDispatch> {
  if (!continuesSessions(env)) {
    return { ok: false, reason: "not_configured" };
  }
  try {
    const route = await loadSummaryRoute(sb, args.tenantId);
    if (!route) {
      return { ok: false, reason: "not_configured" };
    }
    const conversationId = await summaryConversation(sb, route);
    if (!args.manual && (await hasOpenSummaryRequest(sb, args))) {
      console.log(
        "[meeting-summary] Claude summary already requested",
        args.recordingId,
      );
      return {
        ok: true,
        conversation_id: conversationId,
        session_id: "",
        external_url: null,
        writer: "claude",
      };
    }
    const requestId = await recordSummaryRequest(
      sb,
      route,
      conversationId,
      args.job,
    );
    const prompt = buildClaudeSummaryPrompt({
      requestId,
      targetName: args.job.target_name,
      recordingInfo: args.recordingInfo,
      focusPrompt: args.focusPrompt ?? "",
      supabaseProjectRef: projectRefOf(env.SUPABASE_URL),
    });
    const send = summarySend(route, conversationId, prompt);
    const result = await deliverToLiveSession(sb, send, prompt);
    const refused =
      result.status === "failed" && result.error === SESSION_REFUSED;
    if (refused && (await parkRequest(sb, send, requestId, prompt))) {
      // A replaced session gets the request once the thread re-attaches; the sweep covers it.
      return {
        ok: true,
        conversation_id: conversationId,
        session_id: "",
        external_url: null,
        writer: "claude",
      };
    }
    await closeSummaryRequest(
      sb,
      args.tenantId,
      requestId,
      result.status === "failed" ? (result.error ?? "failed") : null,
    );
    return result.status === "failed"
      ? { ok: false, reason: "thread_failed", detail: result.error }
      : {
          ok: true,
          conversation_id: conversationId,
          session_id: route.cloud_session_id,
          external_url: null,
          writer: "claude",
        };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error("[meeting-summary] Claude summary dispatch failed:", detail);
    return { ok: false, reason: "thread_failed", detail };
  }
}

/** The org's active summary route, or null when it has none. A failed lookup is not "none", so it throws. */
async function loadSummaryRoute(
  sb: DbClient,
  tenantId: string,
): Promise<ProjectRoute | null> {
  const { data, error } = await sb
    .from("carmen_project_routes")
    .select(PROJECT_ROUTE_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("purpose", "meeting_summary")
    .eq("active", true)
    .maybeSingle();
  if (error) {
    throw new Error(`summary route lookup: ${error.message}`);
  }
  return data;
}

/** The hand-off as the project-route delivery takes it; nothing goes back to a chat. */
function summarySend(
  route: ProjectRoute,
  conversationId: string,
  prompt: string,
): ProjectSend {
  return {
    route,
    content: prompt,
    tenantId: route.tenant_id,
    userId: route.owner_user_id,
    conversationId,
    callerName: null,
    replyWhatsapp: null,
  };
}

/** Writes the hand-off's verdict on the request. */
async function closeSummaryRequest(
  sb: DbClient,
  tenantId: string,
  requestId: string,
  error: string | null,
): Promise<void> {
  const { error: updateError } = await sb
    .from("carmen_project_requests")
    .update({ status: error ? "failed" : "sent", error })
    .eq("tenant_id", tenantId)
    .eq("id", requestId);
  if (updateError) {
    console.error(
      `[meeting-summary] request ${requestId} verdict not saved: ${updateError.message}`,
    );
  }
}
