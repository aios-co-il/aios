import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { FastTarget } from "./answer.ts";
import { FAST_LANE_MODELS } from "../llm/fallback-models.ts";
import { resolveLLMTarget } from "../llm/target.ts";

type Labelled = FastTarget & { label: string };

/**
 * The org's OpenRouter brain when it has one (the owner's choice over Gemini credit), else the
 * first fast model the tenant has a key for that can stream, or null.
 */
export async function fastLaneTarget(
  supabase: DbClient,
  tenantId: string,
  openRouter?: () => Promise<Array<Labelled>>,
): Promise<Labelled | null> {
  const routed = await openRouter?.().catch((error: unknown) => {
    console.error("[AGENT] fast-lane OpenRouter lookup failed", error);
    return [];
  });
  if (routed?.length) {
    return routed[0];
  }
  for (const label of FAST_LANE_MODELS) {
    try {
      return { ...(await resolveLLMTarget(supabase, tenantId, label)), label };
    } catch {
      console.error("[AGENT] fast-lane target resolution failed", {
        model: label,
      });
    }
  }

  return null;
}
