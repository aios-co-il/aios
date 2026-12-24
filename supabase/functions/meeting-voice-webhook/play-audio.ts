// Plays an MP3 in the meeting through the bot (Recall output_audio).
import {
  recallApiBase,
  recallApiKey,
  RecallApiError,
} from "../_shared/recall.ts";

export async function sendRecallAudio(
  botId: string,
  mp3Base64: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const key = recallApiKey();
  if (!key) {
    throw new Error("RECALL_API_KEY is not configured");
  }
  const res = await fetchImpl(`${recallApiBase()}/bot/${botId}/output_audio/`, {
    method: "POST",
    headers: {
      Authorization: `Token ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ kind: "mp3", b64_data: mp3Base64 }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new RecallApiError(
      res.status,
      text,
      `Recall output_audio ${res.status}`,
    );
  }
}
