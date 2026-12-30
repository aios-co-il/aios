// The transcribe-recording request: load the recording, then transcribe its
// pre-segmented channel parts or its single file, keeping the row's status.
import {
  logTranscribeRecording,
  logTranscribeResponse,
} from "../_shared/meeting-pipeline-log.ts";
import { isAudioEngine } from "../_shared/transcription-engines/engines.ts";
import { callerMayUseRecording } from "./caller-access.ts";
import { setTranscriptionStatus } from "./recording-status.ts";
import { respondWithChannelParts } from "./respond-channel-parts.ts";
import { respondWithEngine } from "./respond-engine.ts";
import { respondWithSingleFile } from "./respond-single-file.ts";
import { corsHeaders, json } from "./respond.ts";
import { serviceClient } from "./service-client.ts";

export async function handleTranscribe(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { recording_id, engine } = await req.json();
    if (!recording_id) {
      logTranscribeRecording(
        null,
        "",
        null,
        "request",
        "missing_recording_id",
        "error",
      );
      return json({ error: "recording_id is required" }, 400);
    }
    if (engine !== undefined && !isAudioEngine(engine)) {
      return json({ error: "engine must be elevenlabs or openai" }, 400);
    }
    // The service-role client below reads any tenant's recording: only the
    // pipeline or a user who can see the recording may start a transcription.
    if (!(await callerMayUseRecording(req, recording_id))) {
      logTranscribeRecording(
        recording_id,
        "",
        null,
        "access",
        "denied",
        "error",
      );
      return json({ error: "Recording not found" }, 404);
    }

    const supabase = serviceClient();
    const { data: recording, error: recError } = await supabase
      .from("zoom_recordings")
      .select("*")
      .eq("id", recording_id)
      .single();
    if (recError || !recording) {
      logTranscribeRecording(
        recording_id,
        "",
        null,
        "load",
        "not_found",
        "error",
      );
      return json({ error: "Recording not found" }, 404);
    }

    const source = (recording.source as string | null) ?? null;
    logTranscribeRecording(
      recording_id,
      recording.tenant_id,
      source,
      "load",
      "ok",
    );
    if (engine) {
      return await logTranscribeResponse(
        recording_id,
        recording.tenant_id,
        source,
        `engine_${engine}`,
        () => respondWithEngine(recording, engine),
      );
    }
    await setTranscriptionStatus(supabase, recording_id, "processing");

    const audioParts: Array<string> = Array.isArray(recording.audio_file_paths)
      ? recording.audio_file_paths.filter(Boolean)
      : [];
    if (audioParts.length > 0) {
      return await logTranscribeResponse(
        recording_id,
        recording.tenant_id,
        source,
        "channel_parts",
        () =>
          respondWithChannelParts(
            supabase,
            recording_id,
            recording.tenant_id,
            audioParts,
          ),
      );
    }
    return await logTranscribeResponse(
      recording_id,
      recording.tenant_id,
      source,
      "single_file",
      () => respondWithSingleFile(supabase, recording_id, recording),
    );
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : "Unknown error";
    logTranscribeRecording(null, "", null, "handler", "error", "error");
    await markFailedFromBody(req, errMsg);
    return json({ error: errMsg }, 500);
  }
}

/** Best effort: marks the request's recording failed after an unexpected error. */
async function markFailedFromBody(req: Request, errMsg: string) {
  try {
    const body = await req
      .clone()
      .json()
      .catch(() => null);
    if (body?.recording_id) {
      await setTranscriptionStatus(
        serviceClient(),
        body.recording_id,
        "failed",
        undefined,
        errMsg,
      );
    }
  } catch {
    /* best effort */
  }
}
