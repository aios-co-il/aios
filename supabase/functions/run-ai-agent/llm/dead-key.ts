import { isRefusedKey } from "../../_shared/carmen/brain-engine/openrouter-tail.ts";

/**
 * Whether a provider's answer means its key cannot be used at all: refused, or out of credit.
 * A plain rate limit passes by itself, so it does not count.
 */
export function isDeadKey(status: number, body: string): boolean {
  return (
    isRefusedKey(status, body) ||
    status === 402 ||
    /insufficient_quota|no credits|exceeded your current quota|credit balance|credits are depleted|spending cap/i.test(
      body,
    )
  );
}
