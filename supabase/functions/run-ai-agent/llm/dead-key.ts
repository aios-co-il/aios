/**
 * Whether a provider's answer means its key cannot be used at all: refused, or out of credit.
 * A plain rate limit passes by itself, so it does not count.
 */
export function isDeadKey(status: number, body: string): boolean {
  return (
    status === 401 ||
    status === 402 ||
    status === 403 ||
    /insufficient_quota|no credits|exceeded your current quota|credit balance|credits are depleted|spending cap/i.test(
      body,
    )
  );
}
