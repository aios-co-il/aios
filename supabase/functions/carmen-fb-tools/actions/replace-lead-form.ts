import type { FbActionCtx, FbActionResult } from "./context.ts";
import { err } from "../http.ts";
import { fbGet, fbPost } from "../graph.ts";

export async function replaceLeadForm(
  ctx: FbActionCtx,
): Promise<FbActionResult> {
  const { body, token } = ctx;
  const { ad_id, new_form_id } = body;
  if (!ad_id || !new_form_id) {
    return err("ad_id, new_form_id required");
  }
  const ad = await fbGet(ad_id, "creative,account_id", token);
  if (ad?.error) {
    return err("fb_api_error", 400, { fb_error: ad.error });
  }
  if (!ad.creative) {
    throw new TypeError("Cannot read properties of undefined (reading 'id')");
  }
  const before = await fbGet(ad.creative.id, "object_story_spec,name", token);
  const spec = before.object_story_spec || {};
  if (spec.link_data?.call_to_action) {
    spec.link_data.call_to_action = {
      ...spec.link_data.call_to_action,
      value: { lead_gen_form_id: new_form_id },
    };
  }
  if (spec.video_data?.call_to_action) {
    spec.video_data.call_to_action = {
      ...spec.video_data.call_to_action,
      value: { lead_gen_form_id: new_form_id },
    };
  }
  const r = await fbPost(
    `act_${ad.account_id}/adcreatives`,
    {
      name: (before.name || "creative") + " (form swap)",
      object_story_spec: spec,
    },
    token,
  );
  if (!r.ok) {
    return err("fb_api_error", 400, { fb_error: r.json?.error });
  }
  const r2 = await fbPost(
    ad_id,
    { creative: { creative_id: r.json.id } },
    token,
  );
  if (!r2.ok) {
    return err("fb_api_error", 400, { fb_error: r2.json?.error });
  }
  return { ad_id, new_creative_id: r.json.id, new_form_id };
}
