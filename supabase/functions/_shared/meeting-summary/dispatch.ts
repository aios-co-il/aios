/**
 * Where a meeting summary is written outside this function (aios#1769): the org's Claude
 * summary thread, else Cursor Direct. not_configured from both means the caller writes
 * the summary with the platform model itself.
 */
import type { DbClient } from "../supabase-clients.ts";
import {
  dispatchMeetingSummaryToCursor,
  type SummaryDispatch,
} from "../meeting-summary-cursor.ts";
import type { MeetingSummaryJob } from "../meeting-summary-prompts.ts";
import { dispatchMeetingSummaryToClaude } from "./claude-route.ts";
import { guessedCampaignersField } from "./job.ts";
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

/**
 * Hands the summary to the org's Claude thread, or to Cursor when the org has none. A thread
 * that did not take it ends here: its org's summaries are never written by a paid model.
 */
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
  if (claude.reason === "thread_failed") {
    console.error(
      "[meeting-summary] the summary thread did not take the summary:",
      claude.detail ?? "",
    );
    return claude;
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

/** True when the stored transcript is the one being summarized, or cannot be read: the org's route then decides. */
async function storedTranscriptMatches(
  sb: DbClient,
  args: SummaryDispatchArgs,
): Promise<boolean> {
  const { data, error } = await sb
    .from("zoom_recordings")
    .select("transcription")
    .eq("tenant_id", args.tenantId)
    .eq("id", args.recordingId)
    .maybeSingle();
  if (error) {
    console.error("[meeting-summary] transcript lookup failed", error.message);
    return true;
  }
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
    ...guessedCampaignersField(args.guessedCampaignerIds),
  };
}
