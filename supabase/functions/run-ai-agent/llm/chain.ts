import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { KeySource } from "../../_shared/org-keys/key-source.ts";
import type { LLMTarget } from "./contracts.ts";
import { resolveModelId } from "../../_shared/models.ts";
import { FAST_LANE_OPENAI, LLM_FALLBACK_ORDER } from "./fallback-models.ts";
import { keyedModel, loadLLMKeys } from "./target.ts";
import { llmEndpoint } from "../../_shared/llm-endpoint.ts";

/**
 * The models an org's turn may run on, in order, each on the keys the org chose
 * (org-keys/key-source.ts). A model whose provider key is missing is skipped.
 */
export async function buildLLMChain(
  supabase: DbClient,
  tenantId: string,
  primaryFullId: string,
): Promise<Array<LLMTarget>> {
  const keys = await loadLLMKeys(supabase, tenantId).catch(() => null);
  if (!keys) {
    console.warn("[AGENT] No LLM target: the org's keys were not read");
    return [];
  }
  const chain: Array<LLMTarget> = [];
  for (const label of modelOrder(keys.source, primaryFullId)) {
    try {
      chain.push({
        ...keyedModel(keys.settings, label),
        label,
        provider: llmEndpoint(label).provider,
        ...(keys.source === "aios" ? { aiosKey: true } : {}),
      });
    } catch {
      console.warn(`[AGENT] Skipping unavailable LLM target: ${label}`);
    }
  }
  return chain;
}

/**
 * The agent's engine, then the fallbacks. AIOS's keys start on the OpenAI model, the provider
 * AIOS keeps in credit; an org on its own keys ends on it, so an OpenAI key alone is enough.
 */
function modelOrder(source: KeySource | null, engine: string): Array<string> {
  const own = [engine, ...LLM_FALLBACK_ORDER];
  const order = {
    aios: [FAST_LANE_OPENAI, ...own],
    org: [...own, FAST_LANE_OPENAI],
    unset: own,
  }[source ?? "unset"];
  return [...new Set(order.map(resolveModelId))];
}
