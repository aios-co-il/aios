import type { LLMTarget } from "./contracts.ts";

/**
 * Puts the org's OpenRouter brain in front of the first Gemini link: the owner chose
 * OpenRouter over Gemini credit, so Gemini stays only as a fallback behind it. The chain is
 * changed in place; nothing happens without a Gemini link or an OpenRouter brain.
 */
export async function openRouterBeforeGemini(
  chain: Array<LLMTarget>,
  load?: () => Promise<Array<LLMTarget>>,
): Promise<void> {
  const gemini = chain.findIndex((target) => target.provider === "google");
  if (gemini < 0 || !load) {
    return;
  }
  const tail = await load().catch((error: unknown) => {
    console.warn("[AGENT] OpenRouter brain lookup failed", error);
    return [] as Array<LLMTarget>;
  });
  const seen = new Set(
    chain.map((target) => target.connectionId).filter(Boolean),
  );
  chain.splice(
    gemini,
    0,
    ...tail.filter(
      (target) => !target.connectionId || !seen.has(target.connectionId),
    ),
  );
}
