/**
 * Who may use Carmen's voice on the org's OpenAI key. Users with a personal
 * key always use their own key.
 */
import { isNonProductionAppEnv } from "../app-env.ts";

/** Owners who may use the org key on Production. */
export const CARMEN_OWNER_ALLOWLIST = ["david.castelnuovo@gmail.com"];

/**
 * Live voice (`carmen-realtime-session`) and speech (`carmen-speak`).
 * True for an allowlisted owner, and for every signed-in user outside
 * Production (APP_ENV set to a non-production value), so the team can test
 * Carmen's voice on Staging and previews. Unset APP_ENV counts as Production.
 */
export function orgVoiceKeyAllowed(
  email: string | null | undefined,
  appEnv: string | undefined,
): boolean {
  if (email && CARMEN_OWNER_ALLOWLIST.includes(email.toLowerCase())) {
    return true;
  }
  return !!email && isNonProductionAppEnv(appEnv);
}

/**
 * Dictation (speech to text, `transcribe-voice`) may try the org key for any
 * signed-in user, in every environment; the function then requires a tenant
 * membership and quota left today (`claim_voice_transcription`). Live voice
 * and speech keep `orgVoiceKeyAllowed`.
 */
export function orgTranscribeKeyAllowed(
  email: string | null | undefined,
): boolean {
  return !!email;
}

/** Largest audio file `transcribe-voice` accepts (Whisper's own cap is 25 MB). */
export const MAX_TRANSCRIBE_AUDIO_BYTES = 10 * 1024 * 1024;

/** Default org-key transcriptions per user per UTC day; env `TRANSCRIBE_DAILY_LIMIT` overrides. */
export const DEFAULT_TRANSCRIBE_DAILY_LIMIT = 100;

/** The daily org-key quota from `TRANSCRIBE_DAILY_LIMIT`, or the default when unset or not a positive integer. */
export function transcribeDailyLimit(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_TRANSCRIBE_DAILY_LIMIT;
}

/**
 * The refusal for a `claim_voice_transcription` result ('ok', 'no_tenant' or
 * 'limit'), or null for 'ok'. Any other value throws.
 */
export function transcribeClaimRefusal(
  claim: string | null,
): { status: number; error: string } | null {
  if (claim === "ok") {
    return null;
  }
  if (claim === "no_tenant") {
    return { status: 403, error: "tenant_membership_required" };
  }
  if (claim === "limit") {
    return { status: 429, error: "daily_limit_reached" };
  }
  throw new Error(`unexpected claim_voice_transcription result: ${claim}`);
}
