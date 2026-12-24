// Carmen voice notes over the Manus WA gateway — the REAL sender (probe done).
// Confirmed endpoint: POST {gateway}/api/v1/instances/{id}/send/file with
// { to, fileUrl, filename } (2026-07-24; other /send/* audio paths fall through
// to the SPA catch-all). Flow: TTS (ElevenLabs or OpenAI, ogg/opus) → public wa-voice bucket
// → gateway fetches by URL. The request rules are in handler.ts.
import { voiceNoteSpeaker } from "../_shared/carmen/voices/voice-note-speaker.ts";
import { speakable } from "../_shared/carmen/speech/speakable.ts";
import { type DbClient, serviceClient } from "../_shared/supabase-clients.ts";
import { createVoiceNoteHandler, type VoiceLine } from "./handler.ts";
import { loadVoiceLine } from "./line.ts";
import { chooseLineVoice, dbLineVoiceReads } from "./line-voice.ts";

const DEFAULT_GATEWAY = "https://whatsappgw-pzpyrrww.manus.space";
const BUCKET = "wa-voice";
/** How long one voice may take before the default voice speaks instead. */
const SPEAK_TIMEOUT_MS = 30_000;

const db = serviceClient();
const speak = voiceNoteSpeaker();
const voiceReads = dbLineVoiceReads(db);

Deno.serve(
  createVoiceNoteHandler({
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    loadLine: (tenantId, integrationId) =>
      loadVoiceLine(db, tenantId, integrationId),
    lineVoice: (line) => chooseLineVoice(line, voiceReads),
    spoken: (text, tenantId) => speakable(text, { db: () => db, tenantId }),
    speak: (text, voice) =>
      speak(text, AbortSignal.timeout(SPEAK_TIMEOUT_MS), voice),
    storeAudio: (tenantId, audio) => storeAudio(db, tenantId, audio),
    sendFile,
  }),
);

/** Uploads the ogg/opus audio and returns its public URL for the gateway. */
async function storeAudio(
  sb: DbClient,
  tenantId: string,
  audio: Uint8Array,
): Promise<string> {
  await sb.storage
    .createBucket(BUCKET, { public: true })
    .catch((err: unknown) =>
      console.warn("[send-manus-wa-voice] createBucket", err),
    );
  const path = `${tenantId}/${crypto.randomUUID()}.ogg`;
  const upload = () =>
    sb.storage
      .from(BUCKET)
      .upload(path, audio, { contentType: "audio/ogg", upsert: true });
  let up = await upload();
  if (up.error) {
    // Storage sometimes answers one upload with an HTML error page; the next one goes through.
    console.warn(
      `[send-manus-wa-voice] upload failed, trying once more: ${up.error.message}`,
    );
    up = await upload();
  }
  if (up.error) {
    throw new Error(`upload failed: ${up.error.message}`);
  }
  return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Posts the file to the line's gateway; false when the gateway rejects it. */
async function sendFile(
  line: VoiceLine,
  to: string,
  fileUrl: string,
): Promise<boolean> {
  // gatewayUrl is null only when the line has no custom gateway_url (Manus default).
  const gateway = line.gatewayUrl ?? DEFAULT_GATEWAY;
  const r = await fetch(
    `${gateway}/api/v1/instances/${line.instanceId}/send/file`,
    {
      method: "POST",
      headers: { "X-Api-Key": line.apiKey, "Content-Type": "application/json" },
      // voice: our gateway sends it as a voice note (PTT bubble); older ones ignore the flag.
      body: JSON.stringify({
        to,
        fileUrl,
        filename: "carmen-voice.ogg",
        mimeType: "audio/ogg",
        voice: true,
      }),
    },
  );
  const bodyText = (await r.text()).slice(0, 300);
  // The gateway serves its SPA (HTML, 200) for unknown routes — treat as failure
  const isHtml = bodyText.trimStart().startsWith("<");
  if (!r.ok || isHtml) {
    console.error(
      "[send-manus-wa-voice] gateway rejected",
      r.status,
      bodyText.slice(0, 120),
    );
    return false;
  }
  return true;
}
