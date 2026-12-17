// Turn a finished Recall bot into a zoom_recordings row + summary/brief.
//
// Written to be idempotent and safe to re-run: the webhook calls it as soon as
// `bot.done` arrives, and meeting-bot-reconcile calls it again for sessions that
// never reached `done` (edge function killed mid-download, transcript artifact
// still processing when the meeting ended, etc.).
import {
  queueMeetingBotVideoCopy,
  waitForMeetingBotVideoCopy,
} from "./meeting-bot/pipeline-video.ts";
import { waitForStoredVideo } from "./meeting-bot/wait-stored-video.ts";
import type { DbClient } from "./supabase-clients.ts";
import {
  extractRecallDownloads,
  recallTranscriptToText,
  retrieveRecallBot,
} from "./recall.ts";
import {
  logMeetingBotFinalize,
  logMeetingBotStep,
} from "./meeting-pipeline-log.ts";
import { runRecordingPipeline } from "./recording-pipeline.ts";
import { defaultBotTopic, type MeetingPlatform } from "./meeting-url.ts";
import { DEFAULT_ASSISTANT_NAME } from "./carmen/assistant-name.ts";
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
import {
  meetingBotRetranscribeScribeEnabled,
  refreshMeetingBotTranscriptionFromScribe,
} from "./meeting-bot/scribe-retranscribe.ts";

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
        outcome: "failed",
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
          outcome: "awaiting_transcript",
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
      outcome: "no_recording",
      detail: "bot produced no media",
    });
  }

  const preferScribeRetranscribe = meetingBotRetranscribeScribeEnabled();
  let recallTranscription: string | null = null;
  if (transcriptUrl) {
    try {
      const trRes = await fetch(transcriptUrl);
      if (trRes.ok) {
        const parsed = recallTranscriptToText(await trRes.json());
        recallTranscription = parsed.trim() ? parsed : null;
      } else {
        logMeetingBotStep(
          session,
          session.zoom_recording_id,
          "transcript",
          `fetch_http_${trRes.status}`,
          "error",
        );
      }
    } catch {
      logMeetingBotStep(
        session,
        session.zoom_recording_id,
        "transcript",
        "fetch_error",
        "error",
      );
    }
  }
  let transcription: string | null = preferScribeRetranscribe
    ? null
    : recallTranscription;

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
    session.meeting_topic || defaultBotTopic(platform, assistantName);

  const name: RecordingName = {
    meeting_topic: topic,
    // A name someone gave the bot (dialog or Carmen) is kept over the summary's (AIO-563).
    topic_set_manually: !isDefaultBotTopicFor(topic, platform, assistantName),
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
  if (transcription) {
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
        "id, tenant_id, meeting_id, source, client_id, lead_id, agency_id, campaigner_ids, summary_scope, meeting_topic, start_time, duration, host_email, transcription, calendar_event_id",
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
        "id, tenant_id, meeting_id, source, client_id, lead_id, agency_id, campaigner_ids, summary_scope, meeting_topic, start_time, duration, host_email, transcription, calendar_event_id",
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

  if (preferScribeRetranscribe && recordingId) {
    const scribeText = await refreshMeetingBotTranscriptionFromScribe(
      admin,
      session,
      recordingId,
      recallTranscription,
      audioUrl,
      MAX_WHISPER_FALLBACK_BYTES,
    );
    if (scribeText) {
      transcription = scribeText;
      recording.transcription = scribeText;
    }
  }

  // No transcript yet. Recall's own artifact is still the best source, so wait
  // for a later retry rather than burning a Whisper pass on partial media.
  if (!transcription) {
    const awaitingRecallOnly = !preferScribeRetranscribe || !audioUrl;
    if (awaitingRecallOnly && !waitedTooLong && transcriptStatus !== "failed") {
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
        outcome: "awaiting_transcript",
        detail: `transcript status: ${transcriptStatus}`,
      });
    }

    // Fall back to Whisper on the small mixed-audio artifact when Recall's
    // transcription failed outright or is never going to arrive.
    let fallbackDone = false;
    if (audioUrl && recordingId) {
      try {
        fallbackDone = await storeMeetingBotMixedAudio(
          admin,
          session,
          recordingId,
          audioUrl,
          MAX_WHISPER_FALLBACK_BYTES,
        );
      } catch {
        logMeetingBotStep(
          session,
          recordingId,
          "audio_fallback",
          "error",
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

  await waitForMeetingBotVideoCopy(
    admin,
    session.tenant_id,
    recording.id,
    videoUrl,
  );

  try {
    await runRecordingPipeline(admin, {
      recording,
      createdByUserId: session.created_by,
      briefSource: "meeting_bot",
      skipTranscribe: !!transcription,
    });
  } finally {
    // Queue the copy even when the pipeline throws: the video retry only
    // picks up done sessions, and Recall drops the media after retention.
    await queueMeetingBotVideoCopy(admin, session, videoUrl);
  }

  await admin
    .from("meeting_bot_sessions")
    .update({
      status: "done",
      updated_at: new Date().toISOString(),
    })
    .eq("id", session.id);

  return logMeetingBotFinalize(session, recordingId, "complete", {
    outcome: "done",
    detail: transcription
      ? `transcript ${transcription.length} chars`
      : "transcribed via fallback",
  });
}

/**
 * True when `topic` is the name the bot gave an unnamed meeting: after the assistant who joined
 * it, or after Carmen for sessions dispatched before names came from one source (AIO-592).
 */
function isDefaultBotTopicFor(
  topic: string,
  platform: MeetingPlatform,
  assistantName: string,
): boolean {
  return [assistantName, DEFAULT_ASSISTANT_NAME].some(
    (name) => topic === defaultBotTopic(platform, name),
  );
}
