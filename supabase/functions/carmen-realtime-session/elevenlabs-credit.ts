import type { ElevenLabsConfig } from "./elevenlabs-session.ts";
import { readElevenLabsCredit } from "../_shared/carmen/voices/elevenlabs-subscription.ts";

/**
 * False only when the ElevenLabs account says its credits are used up. ElevenLabs still hands
 * out a signed URL then, and the call hangs on "connecting", so the app is sent to OpenAI
 * instead. Any doubt (no permission, timeout, an unknown answer) lets the call go ahead.
 */
export async function hasVoiceCredit(
  config: ElevenLabsConfig,
  fetcher: typeof fetch,
): Promise<boolean> {
  const credit = await readElevenLabsCredit(config.apiKey, fetcher);
  return !credit || credit.used < credit.limit;
}
