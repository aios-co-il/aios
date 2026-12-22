// The one way edge functions call Green API. Its URLs carry the line's token
// in the path, and Deno's transport errors print the URL, so an error that
// left here unchanged would carry the token into logs, stored errors and
// responses.

/**
 * fetch for a Green API URL. A failed request rejects with an error of the
 * same name (TimeoutError, AbortError…) whose text has no token.
 */
export async function fetchGreenApi(
  url: string,
  init: RequestInit,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  try {
    return await fetchImpl(url, init);
  } catch (error) {
    throw withoutToken(error);
  }
}

/** /waInstance<id>/<method>/<token>: everything after the method is secret. */
const TOKEN_IN_PATH = /(\/waInstance[^/\s]*\/[^/\s]+\/)[^\s"'<>)]+/g;

/** A new error, so neither the original's cause nor its stack is kept. */
function withoutToken(error: unknown): Error {
  const original = error instanceof Error ? error : new Error(String(error));
  const cause =
    original.cause instanceof Error ? `: ${original.cause.message}` : "";
  const safe = new Error(
    `${original.message}${cause}`.replace(TOKEN_IN_PATH, "$1[redacted]"),
  );
  safe.name = original.name;
  return safe;
}
