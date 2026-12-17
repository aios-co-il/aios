import type { MetaAd, BudgetUpdate } from "../contracts.ts";
import { fbPost } from "../graph.ts";

/** Optionally set the daily budget on the source ad's campaign (default) or ad set. */
export async function updateVariantBudget(
  ad: MetaAd,
  daily_budget: unknown,
  budget_level: unknown,
  token: string,
): Promise<BudgetUpdate | null> {
  let budget_update: BudgetUpdate | null = null;
  if (daily_budget != null && Number.isFinite(Number(daily_budget))) {
    const level = String(budget_level || "campaign").toLowerCase();
    const entityId =
      level === "adset" ? ad.adset_id : ad.campaign_id || ad.adset_id;
    if (entityId) {
      const br = await fbPost(
        entityId,
        {
          daily_budget: Math.round(Number(daily_budget) * 100),
        },
        token,
      );
      budget_update = br.ok
        ? {
            entity_id: entityId,
            level,
            daily_budget: Number(daily_budget),
            ok: true,
          }
        : {
            entity_id: entityId,
            level,
            ok: false,
            fb_error: br.json?.error,
          };
    }
  }
  return budget_update;
}
