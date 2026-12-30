// Case 0: Pre-segmented transcription audio (extension recordings) — each
// part is a standalone file under the Whisper cap. Mic and system audio are
// separate channels (…_mic_partN / …_sys_partN), so speaker attribution is
// a physical fact, not a guess: mic = the recording user, sys = everyone else.
import { mediaKeys } from "../_shared/org-keys/media-keys.ts";
import { transcribeChannelParts } from "./channel-parts.ts";
import { setTranscriptionStatus } from "./recording-status.ts";
import { json } from "./respond.ts";

export async function respondWithChannelParts(
  supabase: any,
  recordingId: string,
  tenantId: string,
  audioParts: Array<string>,
): Promise<Response> {
  try {
    const text = await transcribeChannelParts(
      supabase,
      recordingId,
      audioParts,
      await mediaKeys(supabase, tenantId),
    );
    await setTranscriptionStatus(supabase, recordingId, "completed", text);
    return json({ text });
  } catch (segErr) {
    const msg = segErr instanceof Error ? segErr.message : String(segErr);
    await setTranscriptionStatus(
      supabase,
      recordingId,
      "failed",
      undefined,
      msg,
    );
    return json({ error: msg }, 500);
  }
}
