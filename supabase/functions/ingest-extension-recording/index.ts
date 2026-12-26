// redeploy trigger: rebundle _shared/meeting-summary.ts (rich summary structure + summary_md persistence)
// Post-upload orchestrator for uploaded recordings: Chrome-extension screen
// recordings (video + low-bitrate audio, source='chrome_extension') and manual
// uploads from the Recordings page, lead cards and the Android app (source='manual'). The
// uploader inserts a zoom_recordings row, then calls this function. It responds
// 202 immediately and continues in the background:
//   transcribe (from audio_file_path) → if client assigned: Hebrew summary →
//   DOCX → client attachments → auto marketing brief (draft).
import type {} from "../_shared/edge-runtime.d.ts";
import {
  type RecordingRow,
  runRecordingPipeline,
} from "../_shared/recording-pipeline.ts";
import { serviceClient, userClient } from "../_shared/supabase-clients.ts";
import { briefSourceFor } from "./brief-source.ts";
import { recordingForCaller } from "./caller-recording.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Missing authorization" }, 401);
    }

    const caller = userClient(authHeader);
    const {
      data: { user },
      error: authError,
    } = await caller.auth.getUser();
    if (authError || !user) {
      return json({ error: "Unauthorized" }, 401);
    }

    const { recording_id } = await req.json();
    if (!recording_id) {
      return json({ error: "recording_id is required" }, 400);
    }

    const admin = serviceClient();
    const recording = await recordingForCaller(
      caller,
      admin,
      user.id,
      recording_id,
    );
    if (!recording) {
      return json({ error: "Recording not found" }, 404);
    }
    if (
      !recording.file_path &&
      !recording.audio_file_path &&
      !recording.audio_file_paths?.length
    ) {
      return json({ error: "Recording has no uploaded file" }, 400);
    }

    // Recovery healing: if the recorder window died before finalize, the row
    // has progressive audio parts but no playable file/duration — point
    // playback at the first part so the recording is usable end-to-end.
    if (!recording.file_path && recording.audio_file_paths?.length) {
      const parts: Array<string> = recording.audio_file_paths;
      const micParts = parts.filter((p: string) =>
        /_mic_part\d+\./.test(p),
      ).length;
      const healed = {
        file_path: parts[0],
        ...(recording.duration
          ? {}
          : { duration: Math.max(1, (micParts || parts.length) * 10) }),
      };
      await admin.from("zoom_recordings").update(healed).eq("id", recording_id);
    }

    await admin
      .from("zoom_recordings")
      .update({ transcription_status: "processing", transcription_error: null })
      .eq("id", recording_id);

    const background = (async () => {
      try {
        await runRecordingPipeline(admin, {
          // summary_scope is text in the types; its check constraint holds it to the union.
          recording: recording as RecordingRow,
          createdByUserId: user.id,
          briefSource: briefSourceFor(recording.source),
        });
      } catch (err) {
        console.error("[ingest-extension-recording] background error:", err);
        await admin
          .from("zoom_recordings")
          .update({
            transcription_error:
              err instanceof Error ? err.message : String(err),
          })
          .eq("id", recording_id);
      }
    })();

    if (
      typeof EdgeRuntime !== "undefined" &&
      (EdgeRuntime as { waitUntil?: (p: Promise<unknown>) => void }).waitUntil
    ) {
      EdgeRuntime.waitUntil(background);
    } else {
      await background;
    }

    return json({ queued: true, recording_id }, 202);
  } catch (error) {
    console.error("[ingest-extension-recording] error:", error);
    return json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
});
