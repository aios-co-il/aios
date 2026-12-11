import { MANYCHAT_BASE_URL } from "../integration.ts";
import { extractSubscriberId } from "../subscriber-lookup.ts";

/** One findBySystemField lookup; only phone and email work there, not wa_id. */
export async function findBySystemPhone(
  apiKey: string,
  candidate: string,
): Promise<string | null> {
  const findResponse = await fetch(
    `${MANYCHAT_BASE_URL}/subscriber/findBySystemField?phone=${encodeURIComponent(candidate)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    },
  );
  return extractSubscriberId(await findResponse.json());
}

/** The first candidate ManyChat knows; a failed lookup moves to the next one. */
export async function findFirstBySystemPhone(
  apiKey: string,
  candidates: Array<string>,
): Promise<string | null> {
  for (const candidate of candidates) {
    try {
      const foundId = await findBySystemPhone(apiKey, candidate);
      if (foundId) {
        return foundId;
      }
    } catch {
      // Try the next phone candidate before falling back to custom-field lookup.
    }
  }
  return null;
}
