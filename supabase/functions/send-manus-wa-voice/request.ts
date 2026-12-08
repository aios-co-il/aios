/** The send-manus-wa-voice request body, read and checked (handler.ts has the rules). */

export type VoiceNoteRequest = {
  tenantId: string;
  integrationId: string;
  to: string;
  /** What to speak; empty when the note is already recorded. */
  text: string;
  /** The recorded note to send as it is, or null to speak `text`. */
  audioUrl: string | null;
};

/** The request body, or null when a required field is missing or the text has nothing to say. */
export async function readRequest(
  req: Request,
): Promise<VoiceNoteRequest | null> {
  const body: unknown = await req.json().catch(() => null);
  if (typeof body !== "object" || body === null) {
    return null;
  }
  const { tenant_id, integration_id, to, text, audio_url } = body as Record<
    string,
    unknown
  >;
  const clean = typeof text === "string" ? cleanForSpeech(text) : "";
  const audioUrl =
    typeof audio_url === "string" && /^https:\/\/\S+$/.test(audio_url)
      ? audio_url
      : null;
  if (
    typeof tenant_id !== "string" ||
    !tenant_id ||
    typeof integration_id !== "string" ||
    !integration_id ||
    typeof to !== "string" ||
    !to ||
    (!clean && !audioUrl)
  ) {
    return null;
  }

  return {
    tenantId: tenant_id,
    integrationId: integration_id,
    to,
    text: clean,
    audioUrl,
  };
}

/** The text without markdown noise, so text-to-speech reads clean prose. */
function cleanForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_#>~|]/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}
