/**
 * Runs the setup while the fast lane thinks, so a turn it hands over pays for whichever is slower
 * instead of both. A fast answer returns at once; the setup left running then only reads, and its
 * failure is logged. Without a fast answer, the setup's own result or error stands.
 */
export async function runBesideFastLane<T>(
  fastLaneReply: Promise<Response | null> | null | undefined,
  setup: () => Promise<T>,
): Promise<Response | T> {
  const settled = setup().then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );

  const fastReply = await fastLaneReply;
  if (fastReply) {
    settled.then((result) => {
      if (!result.ok) {
        console.error(
          "[AGENT] setup beside a fast answer failed",
          result.error,
        );
      }
    });
    return fastReply;
  }

  const result = await settled;
  if (!result.ok) {
    throw result.error;
  }

  return result.value;
}
