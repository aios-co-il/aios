import type { FbActionCtx, FbActionResult } from "./context.ts";
import { err } from "../http.ts";
import { fbGet, fbPost } from "../graph.ts";

export async function createAdset(ctx: FbActionCtx): Promise<FbActionResult> {
  const { body, token } = ctx;
  const {
    campaign_id,
    name,
    daily_budget,
    billing_event = "IMPRESSIONS",
    optimization_goal = "LEAD_GENERATION",
    targeting,
    start_time,
    end_time,
    status = "PAUSED",
  } = body;
  if (!campaign_id || !name || !targeting) {
    return err("campaign_id, name, targeting required");
  }
  // resolve ad account from campaign
  const camp = await fbGet(campaign_id, "account_id,name", token);
  if (camp?.error) {
    return err("fb_api_error", 400, { fb_error: camp.error });
  }
  const params: {
    name: string;
    campaign_id: string;
    billing_event: string;
    optimization_goal: string;
    targeting: NonNullable<typeof targeting>;
    status: string;
    daily_budget?: number;
    start_time?: string;
    end_time?: string;
  } = {
    name,
    campaign_id,
    billing_event,
    optimization_goal,
    targeting,
    status,
  };
  if (daily_budget != null) {
    params.daily_budget = Math.round(Number(daily_budget) * 100);
  }
  if (start_time) {
    params.start_time = start_time;
  }
  if (end_time) {
    params.end_time = end_time;
  }
  const r = await fbPost(`act_${camp.account_id}/adsets`, params, token);
  if (!r.ok) {
    return err("fb_api_error", 400, { fb_error: r.json?.error });
  }
  return { adset_id: r.json.id, campaign_id };
}
