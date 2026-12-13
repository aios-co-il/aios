import type { FbActionCtx, FbActionResult } from "./context.ts";
import { err } from "../http.ts";
import { fbGet, fbPost } from "../graph.ts";

export async function createAd(ctx: FbActionCtx): Promise<FbActionResult> {
  const { body, token } = ctx;
  const { adset_id, name, creative_id, status = "PAUSED" } = body;
  if (!adset_id || !name || !creative_id) {
    return err("adset_id, name, creative_id required");
  }
  const adset = await fbGet(adset_id, "account_id", token);
  if (adset?.error) {
    return err("fb_api_error", 400, { fb_error: adset.error });
  }
  const r = await fbPost(
    `act_${adset.account_id}/ads`,
    { name, adset_id, creative: { creative_id }, status },
    token,
  );
  if (!r.ok) {
    return err("fb_api_error", 400, { fb_error: r.json?.error });
  }
  return { ad_id: r.json.id, adset_id };
}
