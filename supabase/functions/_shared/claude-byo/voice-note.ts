/** A voice note in a private chat between a person and their own Claude, spoken by AIOS. */

/** Longer than send-manus-wa-voice gives the speech itself, so a stuck line can't hold the caller. */
const VOICE_NOTE_TIMEOUT_MS = 60_000;

/** The org's line and the chat on it. */
export type VoiceNoteTarget = {
  tenantId: string;
  integrationId: string;
  phone: string;
};

/** Speaks the text into the chat; false, and logged, when it was not sent. */
export async function sendOwnChatVoiceNote(
  target: VoiceNoteTarget,
  text: string,
): Promise<boolean> {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const res = await fetch(
    `${Deno.env.get("SUPABASE_URL") ?? ""}/functions/v1/send-manus-wa-voice`,
    {
      method: "POST",
      signal: AbortSignal.timeout(VOICE_NOTE_TIMEOUT_MS),
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tenant_id: target.tenantId,
        integration_id: target.integrationId,
        to: `${target.phone}@c.us`,
        text,
      }),
    },
  );
  if (!res.ok) {
    console.error(`[claude-byo] voice note not sent: ${res.status}`);
  }
  return res.ok;
}
