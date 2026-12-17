import type { FbActionCtx, FbActionResult } from "./context.ts";
import { err } from "../http.ts";
import { fbPost } from "../graph.ts";
import { getClientAdAccount } from "../ad-account.ts";

export async function createCampaign(
  ctx: FbActionCtx,
): Promise<FbActionResult> {
  const { body, supabase, tenant_id, token } = ctx;
  const {
    client_id,
    name,
    objective = "OUTCOME_LEADS",
    special_ad_categories = [],
    status = "PAUSED",
    daily_budget,
  } = body;
  if (!client_id || !name) {
    return err("client_id, name required");
  }
  const adAccount = await getClientAdAccount(supabase, tenant_id, client_id);
  if (!adAccount) {
    return err("client_no_ad_account");
  }
  const params: {
    name: string;
    objective: string;
    status: string;
    special_ad_categories: Array<string>;
    daily_budget?: number;
  } = { name, objective, status, special_ad_categories };
  if (daily_budget != null) {
    params.daily_budget = Math.round(Number(daily_budget) * 100);
  }
  const r = await fbPost(
    `act_${adAccount.replace(/^act_/, "")}/campaigns`,
    params,
    token,
  );
  if (!r.ok) {
    return err("fb_api_error", 400, { fb_error: r.json?.error });
  }
  return {
    campaign_id: r.json.id,
    name,
    status,
    ad_account: adAccount,
  };
}
