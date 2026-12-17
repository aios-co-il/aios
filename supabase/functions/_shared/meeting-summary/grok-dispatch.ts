import { logMeetingSummaryGrok } from "../meeting-pipeline-log.ts";
import type { DbClient } from "../supabase-clients.ts";
import type { MeetingSummaryJob } from "../meeting-summary-prompts.ts";
import { buildMeetingSummaryJob } from "./cursor-job.ts";
import {
  buildMeetingGrokContext,
  transcriptForWebhook,
} from "./grok-context.ts";
import { loadTenantMeetingGrokSettings } from "./grok-settings.ts";
import { postMeetingSummaryGrokWebhook } from "./grok-webhook-post.ts";
import type { CursorSummaryArgs, SummaryDispatch } from "./cursor-types.ts";

/** Hands an open recording summary to the tenant Grok Bot routine webhook. */
export async function dispatchMeetingSummaryToGrok(
  // deno-lint-ignore no-explicit-any
  admin: any,
  args: CursorSummaryArgs,
): Promise<SummaryDispatch> {
  const settings = await loadTenantMeetingGrokSettings(admin, args.tenantId);
  if (!settings) {
    return { ok: false, reason: "not_configured" };
  }

  const job: MeetingSummaryJob = buildMeetingSummaryJob({
    ...args,
    createdBy: args.createdBy ?? args.userId ?? null,
  });
  const summaryJob = { purpose: "meeting_summary" as const, ...job };

  const { data: recording, error: recErr } = await admin
    .from("zoom_recordings")
    .select("meeting_topic, start_time, host_email")
    .eq("tenant_id", args.tenantId)
    .eq("id", args.recordingId)
    .maybeSingle();
  if (recErr || !recording) {
    logMeetingSummaryGrok(
      args.tenantId,
      args.recordingId,
      null,
      "load_recording",
      "missing",
      "error",
    );
    return { ok: false, reason: "error", detail: recErr?.message };
  }

  const context = await buildMeetingGrokContext(admin, {
    tenantId: args.tenantId,
    transcript: args.transcript,
    recordingInfo: args.recordingInfo,
    recording,
  });

  const { data: started, error: startErr } = await admin.rpc(
    "meeting_summary_grok_job_start",
    {
      p_tenant_id: args.tenantId,
      p_recording_id: args.recordingId,
      p_summary_job: summaryJob,
      p_context: context,
    },
  );
  if (startErr || !started?.job_id || !started?.job_token) {
    const detail = startErr?.message || "job_start failed";
    logMeetingSummaryGrok(
      args.tenantId,
      args.recordingId,
      null,
      "job_start",
      detail,
      "error",
    );
    return { ok: false, reason: "error", detail };
  }

  const jobId = String(started.job_id);
  const jobToken = String(started.job_token);
  const inline = transcriptForWebhook(args.transcript);

  try {
    const delivered = await postMeetingSummaryGrokWebhook({
      url: settings.url,
      auth: settings.auth,
      body: {
        kind: "meeting_summary",
        job_id: jobId,
        tenant_id: args.tenantId,
        recording_id: args.recordingId,
        job_token: jobToken,
        transcript: inline.transcript,
        transcript_via_rpc: inline.transcript_via_rpc,
        summary_job: summaryJob,
        meeting: context.meeting,
        title_format: context.title_format,
        template_sections: context.template_sections,
        clients: context.clients,
        team_members: context.team_members,
      },
    });
    await admin
      .from("meeting_summary_grok_jobs")
      .update({
        dispatched_at: new Date().toISOString(),
        webhook_run_id: delivered.id,
      })
      .eq("id", jobId)
      .eq("tenant_id", args.tenantId);
    logMeetingSummaryGrok(
      args.tenantId,
      args.recordingId,
      jobId,
      "webhook_post",
      "ok",
    );
    return {
      ok: true,
      conversation_id: "",
      session_id: jobId,
      external_url: null,
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    logMeetingSummaryGrok(
      args.tenantId,
      args.recordingId,
      jobId,
      "webhook_post",
      detail,
      "error",
    );
    await admin
      .from("meeting_summary_grok_jobs")
      .update({ fallback_at: new Date().toISOString() })
      .eq("id", jobId)
      .eq("tenant_id", args.tenantId);
    return { ok: false, reason: "error", detail };
  }
}
