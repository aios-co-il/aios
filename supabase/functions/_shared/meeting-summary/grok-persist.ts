import { logMeetingSummaryGrok } from "../meeting-pipeline-log.ts";
import type { DbClient } from "../supabase-clients.ts";
import { maybeCreateMarketingBrief } from "../meeting-summary.ts";
import { resolveOpenAIKey } from "../ai.ts";
import { copyToMeetingRecordings } from "./meeting-copy.ts";
import { parseSummaryExtras, type SummaryTask } from "./extras-parse.ts";
import { saveSummaryForTarget } from "./save-for-target.ts";
import { meetingSummaryJobFromMetadata } from "../meeting-summary-prompts.ts";

type GrokSubmitPayload = {
  client_id: string;
  title: string;
  summary_md: string;
  extras?: { short?: string; tasks?: Array<unknown> };
  tasks?: Array<{
    title: string;
    owner_member_id?: string | null;
    owner_text?: string | null;
    due_date?: string | null;
  }>;
};

function mergeExtras(payload: GrokSubmitPayload): {
  short: string;
  tasks: Array<SummaryTask>;
} {
  const fromPayload = payload.extras;
  const short =
    typeof fromPayload?.short === "string" && fromPayload.short.trim()
      ? fromPayload.short.trim()
      : payload.summary_md.slice(0, 400);
  const tasks: Array<SummaryTask> = [];
  const rows = payload.tasks?.length
    ? payload.tasks
    : Array.isArray(fromPayload?.tasks)
      ? (fromPayload!.tasks as Array<Record<string, unknown>>).map((t) => ({
          title: String(t.title || ""),
          owner_text: t.owner ? String(t.owner) : null,
          due_date: t.due_date ? String(t.due_date) : null,
        }))
      : [];
  for (const row of rows) {
    const title = row.title?.trim();
    if (!title) {
      continue;
    }
    tasks.push({
      title: title.slice(0, 200),
      owner: row.owner_text?.trim() || null,
      due_date: row.due_date?.trim() || null,
      due_text: null,
    });
  }
  return parseSummaryExtras({ short, tasks });
}

/** Writes a submitted Grok job onto the recording and client (same path as Claude/Cursor). */
export async function persistGrokMeetingSummaryJob(
  admin: DbClient,
  jobId: string,
): Promise<void> {
  const { data: row, error } = await admin
    .from("meeting_summary_grok_jobs")
    .select(
      "id, tenant_id, recording_id, summary_job, submitted_payload, submitted_at",
    )
    .eq("id", jobId)
    .maybeSingle();
  if (error || !row?.submitted_payload || !row.submitted_at) {
    throw new Error(error?.message || "job not submitted");
  }

  const payload = row.submitted_payload as GrokSubmitPayload;
  const baseJob = meetingSummaryJobFromMetadata(row.summary_job);
  if (!baseJob || baseJob.tenant_id !== row.tenant_id) {
    throw new Error("invalid summary job on row");
  }

  const { data: client } = await admin
    .from("clients")
    .select("name")
    .eq("tenant_id", row.tenant_id)
    .eq("id", payload.client_id)
    .maybeSingle();
  const targetName = client?.name || baseJob.target_name;

  const extras = mergeExtras(payload);
  const summaryMd = payload.summary_md.trim();
  const { fileUrl } = await saveSummaryForTarget(admin, {
    tenant_id: row.tenant_id,
    target_type: "client",
    target_id: payload.client_id,
    target_name: targetName,
    summary: summaryMd,
    recording_id: row.recording_id,
    created_by: baseJob.created_by,
    assign_client_from_summary: baseJob.assign_client_from_summary,
    model: "grok-bot:מסכם-פגישות",
    extras,
  });

  await admin
    .from("zoom_recordings")
    .update({
      client_id: payload.client_id,
      meeting_topic: payload.title?.trim() || undefined,
    })
    .eq("tenant_id", row.tenant_id)
    .eq("id", row.recording_id);

  await copyToMeetingRecordings(
    admin,
    { tenantId: row.tenant_id, recordingId: row.recording_id },
    summaryMd,
    fileUrl,
  ).catch((err) =>
    console.error("[meeting-summary-grok] sibling copy failed", err),
  );

  const openaiKey = await resolveOpenAIKey();
  if (openaiKey) {
    await maybeCreateMarketingBrief(admin, openaiKey, {
      summary: summaryMd,
      tenant_id: row.tenant_id,
      client_id: payload.client_id,
      recording_id: row.recording_id,
      fileUrl,
      source: baseJob.brief_source,
    });
  }

  await admin
    .from("meeting_summary_grok_jobs")
    .update({ completed_at: new Date().toISOString() })
    .eq("id", jobId);

  logMeetingSummaryGrok(
    row.tenant_id,
    row.recording_id,
    jobId,
    "persist",
    "ok",
  );
}
