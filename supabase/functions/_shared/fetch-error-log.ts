/** Log-safe description of a URL (host + path only; no query or credentials). */
export function urlForSafeLog(raw: string): string {
  try {
    const parsed = new URL(raw);
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    return "invalid_url";
  }
}

/** Error name only — never use `Error.message` for fetch failures (URLs leak in Deno). */
export function errorNameForLog(err: unknown): string {
  if (err instanceof Error && err.name) {
    return err.name;
  }
  return "Error";
}

/**
 * Pipeline log fragment for a failed fetch: status, or error name plus optional
 * request target without query tokens.
 */
export function describeFetchFailureForLog(
  err: unknown,
  requestUrl?: string | null,
  responseStatus?: number,
): string {
  if (responseStatus !== undefined && responseStatus > 0) {
    const target = requestUrl ? urlForSafeLog(requestUrl) : "";
    return target
      ? `http_${responseStatus}:${target}`
      : `http_${responseStatus}`;
  }
  const name = errorNameForLog(err);
  const target = requestUrl ? urlForSafeLog(requestUrl) : "";
  return target ? `fetch_error:${name}:${target}` : `fetch_error:${name}`;
}

const ELEVENLABS_SCRIBE_URL = "https://api.elevenlabs.io/v1/speech-to-text";

/** Sanitized console log when ElevenLabs Scribe diarization fetch fails. */
export function logScribeFailure(err: unknown): void {
  console.error(
    "[scribe] failed",
    describeFetchFailureForLog(err, ELEVENLABS_SCRIBE_URL),
  );
}

/** Sanitized console log when ElevenLabs Scribe returns a non-2xx HTTP status. */
export function logScribeHttpError(status: number): void {
  console.error(
    "[scribe] error",
    describeFetchFailureForLog(null, ELEVENLABS_SCRIBE_URL, status),
  );
}
