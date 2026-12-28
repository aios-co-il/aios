/** The ElevenLabs account's credits for the current billing cycle. */

const SUBSCRIPTION_ENDPOINT = "https://api.elevenlabs.io/v1/user/subscription";

/** How long the read may take before the caller goes on without it. */
const READ_TIMEOUT_MS = 2500;

/** Credits used and allowed, and when the cycle resets (null when the account doesn't say). */
export type ElevenLabsCredit = {
  used: number;
  limit: number;
  resetsAt: Date | null;
};

/** The account's credits, or null when it gave no clear answer; the reason is logged. */
export async function readElevenLabsCredit(
  apiKey: string,
  fetcher: typeof fetch = fetch,
): Promise<ElevenLabsCredit | null> {
  try {
    const response = await fetcher(SUBSCRIPTION_ENDPOINT, {
      headers: { "xi-api-key": apiKey },
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    });
    if (!response.ok) {
      await response.body?.cancel();
      console.warn("[elevenlabs-credit] read refused", response.status);
      return null;
    }
    const body = await response.json();
    const used = Number(body?.character_count);
    const limit = Number(body?.character_limit);
    if (!Number.isFinite(used) || !Number.isFinite(limit) || limit <= 0) {
      console.warn("[elevenlabs-credit] answer without credits");
      return null;
    }
    const reset = Number(body?.next_character_count_reset_unix);
    return {
      used,
      limit,
      resetsAt: reset > 0 ? new Date(reset * 1000) : null,
    };
  } catch (e) {
    console.warn(
      "[elevenlabs-credit] read failed",
      e instanceof Error ? e.message : e,
    );
    return null;
  }
}
