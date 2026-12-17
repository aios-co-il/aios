/**
 * Where a meeting summary is written outside this function (aios#1769): Grok Bot when
 * configured, then the org's Claude summary thread, then Cursor Direct. not_configured
 * from all three means the caller writes the summary with the platform model itself.
 */
import type { DbClient } from "../supabase-clients.ts";
import {
  dispatchMeetingSummaryToCursor,
  type SummaryDispatch,
} from "../meeting-summary-cursor.ts";
import type { MeetingSummaryJob } from "../meeting-summary-prompts.ts";
import { dispatchMeetingSummaryToClaude } from "./claude-route.ts";
import { dispatchMeetingSummaryToGrok } from "./grok-dispatch.ts";

/** The summary request, as the pipeline and the summarize button pass it. */
export type SummaryDispatchArgs = Parameters<
  typeof dispatchMeetingSummaryToCursor
>[1];

export type SummaryDispatchOptions = {
  /** After a Grok timeout, skip Grok and use Claude → Cursor → model. */
  skipGrok?: boolean;
};

/** Hands the summary to Grok, else Claude, else Cursor; failures fall through. */
export async function dispatchMeetingSummary(
  sb: DbClient,
  args: SummaryDispatchArgs,
  options: SummaryDispatchOptions = {},
): Promise<SummaryDispatch> {
  if (!options.skipGrok && (await storedTranscriptMatches(sb, args))) {
    const grok = await dispatchMeetingSummaryToGrok(sb, args);
    if (grok.ok) {
      return grok;
    }
    if (grok.reason !== "not_configured") {
      console.error(
        "[meeting-summary] Grok summary was not sent; trying Claude:",
        grok.detail ?? grok.reason,
      );
    }
  }

  // The thread reads the stored transcript, so a transcript the user edited goes to Cursor or local.
  const claude = (await storedTranscriptMatches(sb, args))
    ? await dispatchMeetingSummaryToClaude(sb, {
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
  return await dispatchMeetingSummaryToCursor(sb, args);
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
