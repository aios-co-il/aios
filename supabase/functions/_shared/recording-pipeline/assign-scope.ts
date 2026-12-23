import type { CalendarRecordingMatch } from "../calendar-recording-match/types.ts";
import { matchRecordingToClient } from "../recording-match.ts";
import type { RecordingRow } from "./types.ts";

/** Runs semantic client matching and sets agency scope when still unrecognized. */
// deno-lint-ignore no-explicit-any
export async function assignRecordingScope(
  admin: any,
  opts: {
    recording: RecordingRow;
    recordingId: string;
    openaiKey: string | null;
    meetingTopic: string | null;
    transcription: string;
    calendarMatch: CalendarRecordingMatch | null;
    clientId: string | null;
    leadId: string | null;
    campaignerIds: Array<string>;
    agencyId: string | null;
    summaryScope: RecordingRow["summary_scope"];
  },
): Promise<{
  clientId: string | null;
  campaignerIds: Array<string>;
  agencyId: string | null;
  summaryScope: NonNullable<RecordingRow["summary_scope"]>;
  /** Nobody chose this scope, so the summary may still assign a client. */
  unrecognized: boolean;
  /** The team an automatic guess filed the meeting under; empty when there was no guess. */
  guessedCampaignerIds: Array<string>;
}> {
  let { clientId, campaignerIds, agencyId, summaryScope = "auto" } = opts;
  const leadId = opts.leadId;
  let guessedCampaignerIds: Array<string> = [];

  if (
    opts.openaiKey &&
    !clientId &&
    !leadId &&
    campaignerIds.length === 0 &&
    !agencyId &&
    summaryScope === "auto"
  ) {
    const match = await matchRecordingToClient(admin, opts.openaiKey, {
      tenant_id: opts.recording.tenant_id,
      meeting_topic: opts.meetingTopic,
      transcription: opts.transcription,
      host_email: opts.recording.host_email,
      participant_emails: opts.calendarMatch?.participantEmails,
    });
    if (match.matchType === "client" && match.clientId) {
      if (match.autoAssign) {
        clientId = match.clientId;
        summaryScope = "client";
        const { data: matchedClient } = await admin
          .from("clients")
          .select("agency_id")
          .eq("tenant_id", opts.recording.tenant_id)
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
          .eq("tenant_id", opts.recording.tenant_id)
          .eq("id", opts.recordingId);
      } else {
        await admin
          .from("zoom_recordings")
          .update({ suggested_client_id: match.clientId })
          .eq("tenant_id", opts.recording.tenant_id)
          .eq("id", opts.recordingId);
      }
    } else if (
      match.matchType === "internal" &&
      match.campaignerIds.length > 0
    ) {
      campaignerIds = match.campaignerIds;
      guessedCampaignerIds = match.campaignerIds;
      summaryScope = "campaigner";
      await admin
        .from("zoom_recordings")
        .update({
          client_id: null,
          agency_id: null,
          campaigner_ids: campaignerIds,
          summary_scope: "campaigner",
        })
        .eq("tenant_id", opts.recording.tenant_id)
        .eq("id", opts.recordingId);
    }
  }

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
        .eq("tenant_id", opts.recording.tenant_id)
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
      .eq("tenant_id", opts.recording.tenant_id)
      .eq("id", opts.recordingId);
  }

  return {
    clientId,
    campaignerIds,
    agencyId,
    summaryScope: summaryScope || "auto",
    // The guess reads only the start of the transcript, so a client the summary names wins.
    unrecognized: unrecognized || guessedCampaignerIds.length > 0,
    guessedCampaignerIds,
  };
}
