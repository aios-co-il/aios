// Shared post-recording pipeline: transcribe → match client → summary → brief.
import {
  maybeCreateMarketingBrief,
  saveSummaryForTarget,
} from "./meeting-summary.ts";
import { generateMeetingSummary } from "./meeting-summary/generate.ts";
import { dispatchMeetingSummary } from "./meeting-summary/dispatch.ts";
import { tenantSummaryKey } from "./meeting-summary-openrouter.ts";
import { matchRecordingToClient } from "./recording-match.ts";
import { enrichRecordingFromCalendar } from "./calendar-recording-match.ts";
import { resolveOpenAIKey } from "./ai.ts";

export interface RecordingRow {
  id: string;
  tenant_id: string;
  meeting_id?: string | null;
  source?: string | null;
  client_id: string | null;
  lead_id?: string | null;
  agency_id?: string | null;
  campaigner_ids?: Array<string> | null;
  summary_scope?: "auto" | "client" | "lead" | "campaigner" | "agency" | null;
  meeting_topic: string | null;
  start_time: string | null;
  duration: number | null;
  host_email: string | null;
  transcription: string | null;
  calendar_event_id?: string | null;
}

export interface RunRecordingPipelineOpts {
  recording: RecordingRow;
  createdByUserId?: string | null;
  briefSource: string;
  skipTranscribe?: boolean;
}

// deno-lint-ignore no-explicit-any
export async function runRecordingPipeline(
  admin: any,
  opts: RunRecordingPipelineOpts,
): Promise<void> {
  const { recording, createdByUserId, briefSource, skipTranscribe } = opts;
  const recording_id = recording.id;
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const calendarMatch = await enrichRecordingFromCalendar(admin, recording, {
    preferredUserId: createdByUserId,
  });
  const meetingTopic = calendarMatch?.eventTitle || recording.meeting_topic;
  let clientId = recording.client_id || calendarMatch?.clientId || null;
  const leadId = recording.lead_id || null;
  let campaignerIds = recording.campaigner_ids || [];
  let agencyId = recording.agency_id || null;
  let summaryScope = recording.summary_scope || "auto";

  if (calendarMatch?.clientId && !recording.client_id) {
    summaryScope = "client";
  }

  let transcription: string | null = recording.transcription;
  if (!transcription && !skipTranscribe) {
    const transcribeResponse = await fetch(
      `${SUPABASE_URL}/functions/v1/transcribe-recording`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        },
        body: JSON.stringify({ recording_id }),
      },
    );
    if (!transcribeResponse.ok) {
      console.error(
        "[recording-pipeline] transcription failed:",
        await transcribeResponse.text(),
      );
      return;
    }
    const transcribeResult = await transcribeResponse.json();
    transcription =
      transcribeResult.text || transcribeResult.transcription || null;
  }

  if (!transcription?.trim()) {
    console.log("[recording-pipeline] no transcription, stopping");
    return;
  }

  // Only the matcher and local generation need it: a Claude hand-off does not.
  const OPENAI_API_KEY = await resolveOpenAIKey();

  // Explicit internal/agency assignments must never be reclassified as client
  // meetings by the semantic matcher.
  if (
    OPENAI_API_KEY &&
    !clientId &&
    !leadId &&
    campaignerIds.length === 0 &&
    !agencyId &&
    summaryScope === "auto"
  ) {
    const match = await matchRecordingToClient(admin, OPENAI_API_KEY, {
      tenant_id: recording.tenant_id,
      meeting_topic: meetingTopic,
      transcription,
      host_email: recording.host_email,
    });
    if (match.matchType === "client" && match.clientId) {
      if (match.autoAssign) {
        clientId = match.clientId;
        summaryScope = "client";
        const { data: matchedClient } = await admin
          .from("clients")
          .select("agency_id")
          .eq("id", clientId)
          .maybeSingle();
        await admin
          .from("zoom_recordings")
          .update({
            client_id: clientId,
            agency_id: matchedClient?.agency_id || null,
            suggested_client_id: null,
            campaigner_ids: [],
            summary_scope: "client",
          })
          .eq("id", recording_id);
      } else {
        await admin
          .from("zoom_recordings")
          .update({ suggested_client_id: match.clientId })
          .eq("id", recording_id);
      }
    } else if (
      match.matchType === "internal" &&
      match.campaignerIds.length > 0
    ) {
      campaignerIds = match.campaignerIds;
      summaryScope = "campaigner";
      await admin
        .from("zoom_recordings")
        .update({
          client_id: null,
          agency_id: null,
          campaigner_ids: campaignerIds,
          summary_scope: "campaigner",
        })
        .eq("id", recording_id);
    }
  }

  // An unrecognized recording is still valuable: keep it as a general agency
  // meeting instead of dropping out after transcription. Its summary may then
  // assign the client (AIO-563); a chosen agency scope never is.
  const unrecognized =
    !clientId && campaignerIds.length === 0 && summaryScope === "auto";
  if (unrecognized) {
    summaryScope = "agency";
  }

  if (
    !clientId &&
    (summaryScope === "agency" || summaryScope === "campaigner")
  ) {
    if (!agencyId) {
      const { data: agency } = await admin
        .from("agencies")
        .select("id")
        .eq("tenant_id", recording.tenant_id)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      agencyId = agency?.id || null;
    }
    await admin
      .from("zoom_recordings")
      .update({
        agency_id: agencyId,
        campaigner_ids: campaignerIds,
        summary_scope: summaryScope,
      })
      .eq("id", recording_id);
  }

  const recordingInfo = `נושא הפגישה: ${meetingTopic || "לא צוין"}
תאריך: ${recording.start_time ? new Date(recording.start_time).toLocaleDateString("he-IL") : "לא צוין"}
משך: ${recording.duration ? recording.duration + " דקות" : "לא צוין"}
מארח: ${recording.host_email || "לא צוין"}`;

  let targetType: "client" | "lead" | "campaigner" | "agency";
  let targetId: string, targetName: string;

  if (clientId) {
    const { data: client } = await admin
      .from("clients")
      .select("name")
      .eq("id", clientId)
      .maybeSingle();
    targetType = "client";
    targetId = clientId;
    targetName = client?.name || "client";
  } else if (leadId && summaryScope === "lead") {
    const { data: lead } = await admin
      .from("leads")
      .select("company_name")
      .eq("id", leadId)
      .maybeSingle();
    targetType = "lead";
    targetId = leadId;
    targetName = lead?.company_name || "lead";
  } else if (campaignerIds.length > 0) {
    const { data: team } = await admin
      .from("campaigners")
      .select("id, full_name")
      .in("id", campaignerIds);
    targetType = "campaigner";
    targetId = campaignerIds[0];
    targetName =
      (team || [])
        .map((member: { full_name: string }) => member.full_name)
        .join(", ") || "פגישה פנימית";
  } else {
    if (!agencyId) {
      console.error(
        "[recording-pipeline] no agency available for general summary",
      );
      return;
    }
    const { data: agency } = await admin
      .from("agencies")
      .select("name")
      .eq("id", agencyId)
      .maybeSingle();
    targetType = "agency";
    targetId = agencyId;
    targetName = agency?.name || "סוכנות";
  }

  const dispatched = await dispatchMeetingSummary(admin, {
    tenantId: recording.tenant_id,
    userId: createdByUserId,
    recordingId: recording_id,
    transcript: transcription,
    recordingInfo,
    targetType,
    targetId,
    targetName,
    clientId,
    briefSource,
    createdBy: createdByUserId,
    assignClientFromSummary: unrecognized,
  });
  if (dispatched.ok) {
    console.log(
      "[recording-pipeline] summary handed off (Claude or Cursor)",
      dispatched.external_url,
    );
    return;
  }
  if (dispatched.reason !== "not_configured") {
    console.error(
      "[recording-pipeline] summary hand-off failed:",
      dispatched.reason,
      dispatched.detail || "",
    );
  }

  if (!OPENAI_API_KEY) {
    return console.error("[recording-pipeline] OPENAI_API_KEY not configured");
  }
  const { markdown: summary, model } = await generateMeetingSummary(
    {
      openaiKey: OPENAI_API_KEY,
      openRouterKey: await tenantSummaryKey(admin, recording.tenant_id),
      tenantId: recording.tenant_id,
    },
    transcription,
    recordingInfo,
    "",
  );

  const { fileUrl } = await saveSummaryForTarget(admin, {
    tenant_id: recording.tenant_id,
    target_type: targetType,
    target_id: targetId,
    target_name: targetName,
    summary,
    recording_id,
    created_by: createdByUserId ?? null,
    assign_client_from_summary: unrecognized,
    model,
  });

  if (clientId) {
    await maybeCreateMarketingBrief(admin, OPENAI_API_KEY, {
      summary,
      tenant_id: recording.tenant_id,
      client_id: clientId,
      recording_id,
      fileUrl,
      source: briefSource,
    });
  }
}
