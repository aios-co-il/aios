/** What the user reads when no AI connection of the org can answer: the one connection error the chat shows. */
export const NO_ACTIVE_CONNECTION = "אין שום חיבור פעיל";

/**
 * Whether the provider's answer means its key cannot be used at all: refused, or out of
 * credit. A plain rate limit passes by itself, so it does not count. Pure.
 */
export function isDeadKey(status: number, body: string): boolean {
  return (
    status === 401 ||
    status === 402 ||
    status === 403 ||
    /insufficient_quota|no credits|credit balance|spending cap/i.test(body)
  );
}
