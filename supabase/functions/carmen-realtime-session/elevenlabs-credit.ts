import type { ElevenLabsConfig } from "./elevenlabs-session.ts";

const SUBSCRIPTION_ENDPOINT = "https://api.elevenlabs.io/v1/user/subscription";

/** How long the check may take before the call goes ahead without it. */
const CHECK_TIMEOUT_MS = 2500;

/**
 * False only when the ElevenLabs account says its credits are used up. ElevenLabs still hands
 * out a signed URL then, and the call hangs on "connecting", so the app is sent to OpenAI
 * instead. Any doubt (no permission, timeout, an unknown answer) lets the call go ahead.
 */
export async function hasVoiceCredit(
  config: ElevenLabsConfig,
  fetcher: typeof fetch,
): Promise<boolean> {
  try {
    const response = await fetcher(SUBSCRIPTION_ENDPOINT, {
      headers: { "xi-api-key": config.apiKey },
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    if (!response.ok) {
      return true;
    }
    const body = await response.json();
    const used = Number(body?.character_count);
    const limit = Number(body?.character_limit);
    if (!Number.isFinite(used) || !Number.isFinite(limit) || limit <= 0) {
      return true;
    }
    return used < limit;
  } catch {
    return true;
  }
}
