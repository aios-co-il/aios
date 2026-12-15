export const CONCEPTS_GENERATE_TIMEOUT_MS = 120_000;
export const COPY_GENERATE_TIMEOUT_MS = CONCEPTS_GENERATE_TIMEOUT_MS;

/** The error's message, or the fallback when it is not an Error. */
export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

/** Whether the error comes from an aborted or timed-out request. */
export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error &&
      (error.name === "AbortError" ||
        /aborted|AbortError|timed out/i.test(error.message)))
  );
}

/** Best error text for a failed edge-function call: data, response body, then error. */
export async function invokeErrorMessage(
  error: unknown,
  data: { error?: string } | null,
  fallback: string,
): Promise<string> {
  if (data?.error) {
    return data.error;
  }
  const context =
    error && typeof error === "object"
      ? (error as { context?: Response }).context
      : undefined;
  if (context && typeof context.json === "function") {
    try {
      const body = (await context.json()) as { error?: string };
      if (body?.error) {
        return body.error;
      }
    } catch {
      /* ignore */
    }
  }
  return error instanceof Error ? error.message : fallback;
}
