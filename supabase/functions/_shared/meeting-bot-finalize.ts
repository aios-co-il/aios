// Turn a finished Recall bot into a zoom_recordings row + summary/brief.
//
// Written to be idempotent and safe to re-run: the webhook calls it as soon as
// `bot.done` arrives, and meeting-bot-reconcile calls it again for sessions that
// never reached `done` (edge function killed mid-download, transcript artifact
// still processing when the meeting ended, etc.).
import {
  maybeWaitForMeetingBotVideoCopy,
  queueMeetingBotVideoCopy,
} from "./meeting-bot/pipeline-video.ts";
import { waitForStoredVideo } from "./meeting-bot/wait-stored-video.ts";
import * as recallDl from "./meeting-bot/recall-transcript-download.ts";
import { extractRecallDownloads, retrieveRecallBot } from "./recall.ts";
import {
  logMeetingBotFinalize,
  logMeetingBotStep,
} from "./meeting-pipeline-log.ts";
import { runRecordingPipeline } from "./recording-pipeline.ts";
import type { MeetingPlatform } from "./meeting-url.ts";
import {
  defaultMeetingBotTopic,
  isAutoMeetingBotTopic,
} from "./meeting-bot/bot-name.ts";
import { loadMeetingBotAssistantName } from "./meeting-bot/load-assistant.ts";
import {
  alreadySummarized,
  findExistingRecording,
  finishAlreadySummarized,
  hasSummaryNow,
  type MeetingBotRecordingFields,
  type RecordingName,
  recordingRowFor,
} from "./meeting-bot/existing-recording.ts";
import { storeMeetingBotMixedAudio } from "./meeting-bot/mixed-audio.ts";
import { transcribeMeetingWithEngine } from "./meeting-bot/engine-transcript.ts";
import { loadTranscriptionEngine } from "./transcription-engines/engine-setting.ts";

// Whisper's own ceiling is 25MB; only hand it the small mixed-audio artifact.
const MAX_WHISPER_FALLBACK_BYTES = 24 * 1024 * 1024;
// Give up waiting for a transcript that never becomes available.
const TRANSCRIPT_WAIT_TIMEOUT_MS = 2 * 60 * 60 * 1000;

export type FinalizeOutcome =
  "done" | "awaiting_transcript" | "awaiting_video" | "no_recording" | "failed";

export interface FinalizeResult {
  outcome: FinalizeOutcome;
  detail: string;
}

export interface MeetingBotSession {
  id: string;
  tenant_id: string;
  client_id: string | null;
  lead_id: string | null;
  agency_id: string | null;
  campaigner_ids: Array<string> | null;
  // Text in the schema; the values are auto, client, lead, campaigner, agency.
  summary_scope: string;
  platform: string;
  meeting_topic: string | null;
  external_bot_id: string | null;
  zoom_recording_id: string | null;
  scheduled_start: string | null;
  joined_at: string | null;
  ended_at: string | null;
  created_by: string | null;
}

// deno-lint-ignore no-explicit-any
export async function finalizeMeetingBotSession(
  admin: any,
  session: MeetingBotSession,
): Promise<FinalizeResult> {
  const botId = session.external_bot_id;
  logMeetingBotStep(session, session.zoom_recording_id, "start", "started");
  if (!botId) {
    return logMeetingBotFinalize(
      session,
      session.zoom_recording_id,
      "validate",
      {
        outcome: "failed" as const,
        detail: "session has no external_bot_id",
      },
      "error",
    );
  }

  const botData = await retrieveRecallBot(botId);
  const {
    videoUrl,
    audioUrl,
    transcriptUrl,
    transcriptStatus,
    durationSeconds,
  } = extractRecallDownloads(botData);

  const endedAt = session.ended_at
    ? new Date(session.ended_at).getTime()
    : Date.now();
  const waitedTooLong = Date.now() - endedAt > TRANSCRIPT_WAIT_TIMEOUT_MS;

  if (!videoUrl && !audioUrl && !transcriptUrl) {
    // Either the recording is still being assembled, or the bot never captured
    // anything (kicked before recording, permission denied…). Only the second
    // case is terminal, and waiting is how we tell them apart.
    if (!waitedTooLong) {
      await admin
        .from("meeting_bot_sessions")
        .update({
          status: "processing",
          // Not `ingesting`: that would hold off the webhook and the cron.
          status_detail: "awaiting_media",
          updated_at: new Date().toISOString(),
        })
        .eq("id", session.id);
      return logMeetingBotFinalize(
        session,
        session.zoom_recording_id,
        "media",
        {
          outcome: "awaiting_transcript" as const,
          detail: "no media available yet",
        },
      );
    }
    // status_detail already carries Recall's sub_code, so leave it in place.
    await admin
      .from("meeting_bot_sessions")
      .update({
        status: "done",
        updated_at: new Date().toISOString(),
      })
      .eq("id", session.id);
    return logMeetingBotFinalize(session, session.zoom_recording_id, "media", {
      outcome: "no_recording" as const,
      detail: "bot produced no media",
    });
  }

  let transcription: string | null = null;
  if (transcriptUrl) {
    const recallFetch = await recallDl.fetchRecallTranscriptText(transcriptUrl);
    transcription = recallFetch.text;
    if (recallFetch.fetchOutcome) {
      logMeetingBotStep(
        session,
        session.zoom_recording_id,
        "transcript",
        recallFetch.fetchOutcome,
        "error",
      );
    }
  }

  // Reuse the row from an earlier attempt so retries never duplicate recordings.
  const existing = await findExistingRecording(admin, session, botId);
  let recordingId = existing?.id ?? null;

  const durationMin = durationSeconds
    ? Math.max(1, Math.round(durationSeconds / 60))
    : null;
  const platform = session.platform as MeetingPlatform;
  // The same name dispatch-meeting-bot joined with (AIO-592).
  const assistantName = await loadMeetingBotAssistantName(
    admin,
    session.tenant_id,
  );
  const topic =
    session.meeting_topic || defaultMeetingBotTopic(platform, assistantName);

  const name: RecordingName = {
    meeting_topic: topic,
    // A name someone gave the bot (dialog or Carmen) is kept over the summary's (AIO-563).
    topic_set_manually: !isAutoMeetingBotTopic(topic, platform, assistantName),
  };
  const fields: MeetingBotRecordingFields = {
    tenant_id: session.tenant_id,
    client_id: session.client_id,
    lead_id: session.lead_id,
    agency_id: session.agency_id,
    campaigner_ids: session.campaigner_ids,
    summary_scope: session.summary_scope,
    meeting_id: botId,
    start_time:
      session.joined_at || session.scheduled_start || new Date().toISOString(),
    duration: durationMin,
    source: "meeting_bot",
    recording_url: videoUrl,
  };
  // A summarized recording may already carry the engine's transcript, or one
  // someone picked; a re-run must not put Recall's back.
  if (transcription && !alreadySummarized(existing)) {
    fields.transcription = transcription;
    fields.transcription_status = "completed";
  }
  const row = recordingRowFor(fields, name, existing);

  let recording;
  if (recordingId) {
    const { data, error } = await admin
      .from("zoom_recordings")
      .update(row)
      .eq("id", recordingId)
      .select(
        "id, tenant_id, meeting_id, source, client_id, lead_id, agency_id, campaigner_ids, summary_scope, meeting_topic, topic_set_manually, start_time, duration, host_email, transcription, calendar_event_id",
      )
      .single();
    if (error) {
      throw new Error(`update zoom_recordings failed: ${error.message}`);
    }
    recording = data;
  } else {
    if (!transcription) {
      row.transcription_status = "pending";
    }
    const { data, error } = await admin
      .from("zoom_recordings")
      .insert(row)
      .select(
        "id, tenant_id, meeting_id, source, client_id, lead_id, agency_id, campaigner_ids, summary_scope, meeting_topic, topic_set_manually, start_time, duration, host_email, transcription, calendar_event_id",
      )
      .single();
    if (error) {
      throw new Error(`insert zoom_recordings failed: ${error.message}`);
    }
    recording = data;
    recordingId = data.id;
  }

  await admin
    .from("meeting_bot_sessions")
    .update({
      zoom_recording_id: recordingId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", session.id);

  // Queue the Recall copy as soon as the row exists so Storage keeps pace with
  // summarization instead of starting only after the pipeline returns.
  await queueMeetingBotVideoCopy(admin, session, videoUrl);

  // The webhook and the reconcile cron can both finalize a session; a second
  // run must not summarize again or undo the first run's name (AIO-587).
  if (alreadySummarized(existing)) {
    const result = await finishAlreadySummarized(admin, session);
    return logMeetingBotFinalize(session, recordingId, "idempotent", result);
  }

  // The engine takes the speakers' names from Recall's transcript, so it starts
  // once that transcript is here or is not coming.
  const recallSettled =
    !!transcription || waitedTooLong || transcriptStatus === "failed";
  if (audioUrl && recallSettled) {
    const engine = await loadTranscriptionEngine(admin, session.tenant_id);
    if (engine !== "recall") {
      const engineText = await transcribeMeetingWithEngine(admin, engine, {
        recording,
        audioUrl,
        seconds: durationSeconds ?? 0,
        recallTranscript: transcription,
      });
      if (engineText) {
        transcription = engineText;
        recording.transcription = engineText;
      }
    }
  }

  let fallbackDone = false;
  if (!transcription) {
    if (!recallSettled) {
      await admin
        .from("meeting_bot_sessions")
        .update({
          status: "processing",
          status_detail: `awaiting_transcript${
            transcriptStatus ? `:${transcriptStatus}` : ""
          }`,
          updated_at: new Date().toISOString(),
        })
        .eq("id", session.id);
      return logMeetingBotFinalize(session, recordingId, "transcript", {
        outcome: "awaiting_transcript" as const,
        detail: `transcript status: ${transcriptStatus}`,
      });
    }

    // Fall back to Whisper on the small mixed-audio artifact when Recall's
    // transcription failed outright or is never going to arrive.
    if (audioUrl && recordingId) {
      try {
        fallbackDone = await storeMeetingBotMixedAudio(
          admin,
          session,
          recordingId,
          audioUrl,
          MAX_WHISPER_FALLBACK_BYTES,
        );
      } catch (err) {
        logMeetingBotStep(
          session,
          recordingId,
          "audio_fallback",
          recallDl.describeFetchFailureForLog(err, audioUrl),
          "error",
        );
      }
    }

    if (!fallbackDone) {
      const waiting = await waitForStoredVideo(
        admin,
        session,
        recording.id,
        !!videoUrl,
      );
      if (waiting) {
        return waiting;
      }
    }
  }

  // A run that started before ours may have summarized while we downloaded.
  if (await hasSummaryNow(admin, session.tenant_id, recording.id)) {
    const result = await finishAlreadySummarized(admin, session);
    return logMeetingBotFinalize(session, recordingId, "idempotent", result);
  }

  logMeetingBotStep(session, recordingId, "pipeline", "started");

  await maybeWaitForMeetingBotVideoCopy(
    admin,
    session.tenant_id,
    recording.id,
    {
      transcription,
      videoUrl,
      fallbackDone,
    },
  );

  await runRecordingPipeline(admin, {
    recording,
    createdByUserId: session.created_by,
    briefSource: "meeting_bot",
    skipTranscribe: !!transcription,
  });

  await admin
    .from("meeting_bot_sessions")
    .update({
      status: "done",
      updated_at: new Date().toISOString(),
    })
    .eq("id", session.id);

  return logMeetingBotFinalize(session, recordingId, "complete", {
    outcome: "done" as const,
    detail: transcription
      ? `transcript ${transcription.length} chars`
      : "transcribed via fallback",
  });
}
