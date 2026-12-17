/**
 * Where a meeting summary is written outside this function (aios#1769): the org's Claude
 * summary thread first, then Cursor Direct. not_configured from both means the caller writes
 * the summary with the platform model itself.
 */
import type { DbClient } from "../supabase-clients.ts";
import {
  dispatchMeetingSummaryToCursor,
  type SummaryDispatch,
} from "../meeting-summary-cursor.ts";
import type { MeetingSummaryJob } from "../meeting-summary-prompts.ts";
import { dispatchMeetingSummaryToClaude } from "./claude-route.ts";
import {
  meetingSummarySkipCursorThreshold,
  shouldSkipCursorDispatch,
} from "./long-transcript.ts";

/** The summary request, as the pipeline and the summarize button pass it. */
export type SummaryDispatchArgs = Parameters<
  typeof dispatchMeetingSummaryToCursor
>[1];

export type MeetingSummaryDispatchHooks = {
  dispatchClaude?: typeof dispatchMeetingSummaryToClaude;
  dispatchCursor?: typeof dispatchMeetingSummaryToCursor;
};

/** Hands the summary to Claude, else to Cursor; failures fall through to the next one. */
export async function dispatchMeetingSummary(
  sb: DbClient,
  args: SummaryDispatchArgs,
  hooks: MeetingSummaryDispatchHooks = {},
): Promise<SummaryDispatch> {
  const dispatchClaude = hooks.dispatchClaude ?? dispatchMeetingSummaryToClaude;
  const dispatchCursor = hooks.dispatchCursor ?? dispatchMeetingSummaryToCursor;
  // The thread reads the stored transcript, so a transcript the user edited goes to Cursor or local.
  const claude = (await storedTranscriptMatches(sb, args))
    ? await dispatchClaude(sb, {
        tenantId: args.tenantId,
        recordingId: args.recordingId,
        recordingInfo: args.recordingInfo,
        focusPrompt: args.focusPrompt,
        job: summaryJob(args),
        manual: args.manual,
      })
    : { ok: false as const, reason: "not_configured" as const };
  if (claude.ok) {
    return claude;
  }
  if (claude.reason !== "not_configured") {
    console.error(
      "[meeting-summary] Claude summary was not sent; trying Cursor:",
      claude.detail ?? claude.reason,
    );
  }
  if (shouldSkipCursorDispatch(args.transcript)) {
    const threshold = meetingSummarySkipCursorThreshold();
    console.log(
      "[meeting-summary] routing long transcript to long-context model (skip Cursor)",
      {
        tenant_id: args.tenantId,
        recording_id: args.recordingId,
        transcript_chars: (args.transcript ?? "").length,
        threshold,
      },
    );
    return { ok: false, reason: "not_configured" };
  }
  return await dispatchCursor(sb, args);
}

/** True when the recording's stored transcript is the one being summarized. */
async function storedTranscriptMatches(
  sb: DbClient,
  args: SummaryDispatchArgs,
): Promise<boolean> {
  const { data } = await sb
    .from("zoom_recordings")
    .select("transcription")
    .eq("tenant_id", args.tenantId)
    .eq("id", args.recordingId)
    .maybeSingle();
  const stored = (data?.transcription ?? "").trim();
  return stored !== "" && stored === (args.transcript ?? "").trim();
}

/** The job the summary is saved by, as the Cursor path builds it. */
function summaryJob(args: SummaryDispatchArgs): MeetingSummaryJob {
  return {
    recording_id: args.recordingId,
    target_type: args.targetType,
    target_id: args.targetId,
    target_name: args.targetName,
    tenant_id: args.tenantId,
    created_by: args.createdBy ?? args.userId ?? null,
    client_id:
      args.clientId ?? (args.targetType === "client" ? args.targetId : null),
    brief_source: args.briefSource || "zoom_meeting",
    assign_client_from_summary: !!args.assignClientFromSummary,
  };
}
