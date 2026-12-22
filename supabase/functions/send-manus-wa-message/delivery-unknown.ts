/**
 * The 202 a send answers when its gateway call timed out: the message may or may not have been
 * delivered, so the caller treats it as in flight and must not retry (a retry risks a duplicate).
 * The send's outbound intent is kept, since a delivered message still mirrors back.
 */
export function deliveryUnknownResponse(
  headers: Record<string, string>,
): Response {
  console.warn(
    '[send-manus-wa] aborted without confirmation — returning 202 to signal "delivery unknown, do not retry"',
  );
  return new Response(
    JSON.stringify({
      success: false,
      delivered: "unknown",
      error:
        "Manus gateway did not respond within timeout; message may or may not have been delivered. Not retried to avoid duplicate sends.",
    }),
    {
      status: 202,
      headers: { ...headers, "Content-Type": "application/json" },
    },
  );
}
