import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { FastTarget } from "./answer.ts";
import { FAST_LANE_LAST, FAST_LANE_OPENAI } from "../llm/fallback-models.ts";
import { chatIsLimited } from "../../_shared/org-keys/daily-uses.ts";
import { resolveLLMTarget } from "../llm/target.ts";

export type Labelled = FastTarget & { label: string };

/**
 * The fast lane's models in order: the OpenAI key the tenant runs on, the org's OpenRouter brain
 * when it has one, then Gemini. Empty when none is usable. Only the full path counts a turn against
 * a daily chat limit, so an org that has one gets its OpenRouter brain alone here.
 */
export async function fastLaneTargets(
  supabase: DbClient,
  tenantId: string,
  openRouter?: () => Promise<Array<Labelled>>,
): Promise<Array<Labelled>> {
  const limited = await chatIsLimited(supabase, tenantId);
  const [openai, routed, last] = await Promise.all([
    limited ? [] : ownKey(supabase, tenantId, FAST_LANE_OPENAI),
    (openRouter?.() ?? Promise.resolve([])).catch((error: unknown) => {
      console.error("[AGENT] fast-lane OpenRouter lookup failed", error);
      return [];
    }),
    limited ? [] : ownKey(supabase, tenantId, FAST_LANE_LAST),
  ]);
  return [...openai, ...routed.slice(0, 1), ...last];
}

/** The model on the tenant's own key, or nothing when it has no key for it. */
async function ownKey(
  supabase: DbClient,
  tenantId: string,
  label: string,
): Promise<Array<Labelled>> {
  try {
    return [{ ...(await resolveLLMTarget(supabase, tenantId, label)), label }];
  } catch {
    console.warn("[AGENT] fast-lane model has no key", { model: label });
    return [];
  }
}
