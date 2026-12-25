import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { FastTarget } from "./answer.ts";
import { FAST_LANE_MODELS } from "../llm/fallback-models.ts";
import { resolveLLMTarget } from "../llm/target.ts";

export type Labelled = FastTarget & { label: string };

/**
 * The fast lane's models in order: the org's OpenRouter brain when it has one (the owner's
 * choice), then each fast model the tenant has a key for. Empty when none is usable.
 */
export async function fastLaneTargets(
  supabase: DbClient,
  tenantId: string,
  openRouter?: () => Promise<Array<Labelled>>,
): Promise<Array<Labelled>> {
  const routed = await (openRouter?.() ?? Promise.resolve([])).catch(
    (error: unknown) => {
      console.error("[AGENT] fast-lane OpenRouter lookup failed", error);
      return [];
    },
  );
  const targets: Array<Labelled> = routed.slice(0, 1);
  for (const label of FAST_LANE_MODELS) {
    try {
      targets.push({
        ...(await resolveLLMTarget(supabase, tenantId, label)),
        label,
      });
    } catch {
      console.warn("[AGENT] fast-lane model has no key", { model: label });
    }
  }
  return targets;
}
