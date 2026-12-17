import type { FbActionCtx, FbActionResult } from "./context.ts";
import { err } from "../http.ts";
import { fbPost } from "../graph.ts";

export async function updateBudget(ctx: FbActionCtx): Promise<FbActionResult> {
  const { body, token } = ctx;
  const { entity_id, daily_budget, lifetime_budget } = body;
  if (!entity_id) {
    return err("entity_id required");
  }
  const params: { daily_budget?: number; lifetime_budget?: number } = {};
  if (daily_budget != null) {
    params.daily_budget = Math.round(Number(daily_budget) * 100);
  }
  if (lifetime_budget != null) {
    params.lifetime_budget = Math.round(Number(lifetime_budget) * 100);
  }
  if (!Object.keys(params).length) {
    return err("daily_budget or lifetime_budget required");
  }
  const r = await fbPost(entity_id, params, token);
  if (!r.ok) {
    return err("fb_api_error", 400, { fb_error: r.json?.error });
  }
  return { entity_id, ...params };
}
