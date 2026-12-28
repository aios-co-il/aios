import type { ToolExecutionContext } from "../tool-context.ts";
import type { PublicFetchResult } from "../../_shared/public-fetch.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import {
  AGENT_RECORDINGS_FILTER,
  saveRecording,
  transcribeAgentRecording,
} from "./agent-recording.ts";

type TranscribeRecordingArgs = {
  message_id?: string;
  url?: string;
  title?: string;
  keep?: boolean;
  recording_id?: string;
};

/** What the executor needs beyond the database; tests pass fakes. */
export type TranscribeRecordingPorts = {
  /** A temporary link to the media of a message of this org the caller may read. */
  messageMediaUrl(
    messageId: string,
  ): Promise<{ url: string } | { error: string }>;
  /** Fetches a public address; private hosts are refused. */
  download(
    url: string,
    options: { timeoutMs: number; maxBytes: number; accept: string },
  ): Promise<PublicFetchResult>;
  /** Keeps work running after the tool answered. */
  background(work: Promise<void>): void;
};

/** The file is held in memory while it is copied, so it stays well under the function's 256MB. */
const MAX_FILE_BYTES = 50 * 1024 * 1024;
/** Short enough to answer an MCP client before it gives up. */
const DOWNLOAD_TIMEOUT_MS = 40_000;

/**
 * Transcribes a recording an agent was given: transcribe-recording runs in the background, and a
 * second call with recording_id returns the transcript. The recording joins the org's recordings
 * screen only with keep; otherwise its file is dropped once transcribed. Nothing is sent.
 */
export async function executeTranscribeRecording(
  args: TranscribeRecordingArgs,
  context: ToolExecutionContext,
  ports: TranscribeRecordingPorts,
) {
  // Only the MCP tools reach it, so a member's chat never reads an org recording through it.
  if (context.surface !== "agent_direct") {
    return {
      success: false,
      error: "תמלול הקלטה אפשרי רק מכלי ה-MCP או ממסך ההקלטות במערכת",
    };
  }
  if (args.recording_id) {
    return await transcriptOf(args.recording_id, context);
  }

  const source = await fileUrl(args, ports);
  if ("error" in source) {
    return { success: false, error: source.error };
  }
  const file = await ports.download(source.url, {
    timeoutMs: DOWNLOAD_TIMEOUT_MS,
    maxBytes: MAX_FILE_BYTES,
    accept: "audio/*,video/*",
  });
  if (!file.ok) {
    return { success: false, error: `ההקלטה לא ירדה: ${file.error}` };
  }
  const mime = file.contentType.split(";")[0].trim().toLowerCase();
  if (!/^(audio|video)\/[\w.+-]+$/.test(mime) || file.bytes.length === 0) {
    return {
      success: false,
      error: `הקישור לא מוביל לקובץ שמע או וידאו (${mime || "סוג לא ידוע"})`,
    };
  }

  const recording = await saveRecording(
    {
      bytes: file.bytes,
      mime,
      title: args.title?.trim(),
      keep: args.keep === true,
    },
    context,
  );
  ports.background(transcribeAgentRecording(recording, context));
  return {
    success: true,
    recording_id: recording.id,
    status: "processing",
    message: "התמלול רץ ברקע. קוראים שוב עם recording_id אחרי כחצי דקה.",
  };
}

/** The address of the file: the message's media, or the link that was given. */
async function fileUrl(
  args: TranscribeRecordingArgs,
  ports: TranscribeRecordingPorts,
): Promise<{ url: string } | { error: string }> {
  if (args.message_id) {
    return await ports.messageMediaUrl(args.message_id);
  }
  if (!args.url?.startsWith("https://")) {
    return { error: "צריך message_id של הודעת וואטסאפ או url שמתחיל ב-https" };
  }
  return { url: args.url };
}

/** The state of a recording this tool created, with its transcript once it is ready. */
async function transcriptOf(
  rawId: string,
  { supabase, tenantId }: ToolExecutionContext,
) {
  const recordingId = asUuidOrNull(rawId);
  if (!recordingId) {
    return { success: false, error: "recording_id לא תקין" };
  }
  const { data, error } = await supabase
    .from("zoom_recordings")
    .select(
      "meeting_topic, transcription, transcription_status, transcription_error",
    )
    .eq("tenant_id", tenantId)
    .eq("id", recordingId)
    .or(AGENT_RECORDINGS_FILTER)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    return { success: false, error: "לא נמצאה הקלטה כזו שנמסרה לכלי הזה" };
  }
  return {
    success: data.transcription_status !== "failed",
    recording_id: recordingId,
    title: data.meeting_topic,
    status: data.transcription_status,
    transcript: data.transcription,
    error: data.transcription_error ?? undefined,
  };
}
