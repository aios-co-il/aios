import { resolveOpenAIKey } from "../ai.ts";
import { tenantSummaryKey } from "../meeting-summary-openrouter.ts";
import { generateMeetingSummary } from "./generate.ts";
import { saveSummaryForTarget } from "../meeting-summary.ts";
import { dispatchMeetingSummary } from "./dispatch.ts";
import { logMeetingSummaryGrok } from "../meeting-pipeline-log.ts";
import type { DbClient } from "../supabase-clients.ts";
import type { MeetingSummaryJob } from "../meeting-summary-prompts.ts";

type FallbackJob = {
  id: string;
  tenant_id: string;
  recording_id: string;
  summary_job: unknown;
  context: {
    transcript?: string;
    meeting?: { recording_info?: string };
  } | null;
};

/** Re-runs Claude → Cursor → model for a Grok job that timed out. */
export async function runMeetingSummaryGrokFallback(
  admin: DbClient,
  job: FallbackJob,
): Promise<void> {
  const meta = job.summary_job as MeetingSummaryJob & { purpose?: string };
  const transcript =
    job.context?.transcript ||
    (
      await admin
        .from("zoom_recordings")
        .select("transcription")
        .eq("tenant_id", job.tenant_id)
        .eq("id", job.recording_id)
        .maybeSingle()
    ).data?.transcription ||
    "";
  if (!transcript.trim()) {
    throw new Error("no transcript for fallback");
  }
  const recordingInfo =
    job.context?.meeting?.recording_info ||
    `נושא הפגישה: ${meta.target_name || "לא צוין"}`;

  const dispatched = await dispatchMeetingSummary(
    admin,
    {
      tenantId: job.tenant_id,
      recordingId: job.recording_id,
      transcript,
      recordingInfo,
      focusPrompt: "",
      targetType: meta.target_type,
      targetId: meta.target_id,
      targetName: meta.target_name,
      clientId: meta.client_id,
      briefSource: meta.brief_source,
      createdBy: meta.created_by,
      assignClientFromSummary: meta.assign_client_from_summary,
    },
    { skipGrok: true },
  );
  if (dispatched.ok) {
    logMeetingSummaryGrok(
      job.tenant_id,
      job.recording_id,
      job.id,
      "fallback_dispatch",
      "external",
    );
    return;
  }
  if (dispatched.reason !== "not_configured") {
    throw new Error(dispatched.detail || dispatched.reason);
  }

  const openaiKey = await resolveOpenAIKey();
  if (!openaiKey) {
    throw new Error("no OpenAI key for fallback model");
  }
  const { markdown, model } = await generateMeetingSummary(
    {
      openaiKey,
      openRouterKey: await tenantSummaryKey(admin, job.tenant_id),
      tenantId: job.tenant_id,
    },
    transcript,
    recordingInfo,
    "",
  );
  await saveSummaryForTarget(admin, {
    tenant_id: job.tenant_id,
    target_type: meta.target_type,
    target_id: meta.target_id,
    target_name: meta.target_name,
    summary: markdown,
    recording_id: job.recording_id,
    created_by: meta.created_by,
    assign_client_from_summary: meta.assign_client_from_summary,
    model,
  });
  logMeetingSummaryGrok(
    job.tenant_id,
    job.recording_id,
    job.id,
    "fallback_model",
    "ok",
  );
}
