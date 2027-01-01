/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { buildAdRows } from "./ads.ts";
import { analyzeCallerAllowed } from "./caller.ts";
import { corsHeaders, jsonResponse } from "./cors.ts";
import { resolveFbToken } from "./fb-token.ts";
import { findAnomalies, readSignals, recommend } from "./findings.ts";
import { fetchAdRows, fetchCampaign, fetchInsights } from "./graph.ts";
import { cplFrom } from "./metrics.ts";

/** The campaign fields the answer repeats from Meta. */
function campaignSummary(meta: any) {
  return {
    id: meta.id,
    name: meta.name,
    status: meta.status,
    effective_status: meta.effective_status,
    objective: meta.objective,
    daily_budget: meta.daily_budget,
    lifetime_budget: meta.lifetime_budget,
  };
}

/**
 * Analyzes one campaign: today vs 7 vs 30 days, anomalies, ad-level metrics
 * and recommendations. Reads only; changes nothing at Meta.
 */
export async function handleAnalyze(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (!analyzeCallerAllowed(req)) {
    console.warn(
      "[fb-campaign-analyze] refused a caller that is not a service",
    );
    return jsonResponse({ error: "forbidden" }, 403);
  }
  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    const { tenant_id, client_id, campaign_id } = await req
      .json()
      .catch(() => ({}));
    if (!tenant_id || !campaign_id) {
      return jsonResponse({ error: "tenant_id, campaign_id required" }, 400);
    }
    const token = await resolveFbToken(supabase, tenant_id, client_id);
    if (!token) {
      return jsonResponse({ error: "fb_not_connected" }, 400);
    }
    const meta = await fetchCampaign(campaign_id, token);
    if (meta?.error) {
      return jsonResponse({ error: "fb_api_error", fb_error: meta.error }, 400);
    }
    const [today, last7, last30] = await Promise.all([
      fetchInsights(campaign_id, token, "today"),
      fetchInsights(campaign_id, token, "last_7d"),
      fetchInsights(campaign_id, token, "last_30d"),
    ]);
    const cplToday = cplFrom(today);
    const cpl7 = cplFrom(last7);
    const cpl30 = cplFrom(last30);
    const { adsJson, adInsightsJson } = await fetchAdRows(campaign_id, token);
    const ads = buildAdRows(adsJson, adInsightsJson);
    const signals = readSignals(meta, cplToday, cpl7, last7, last30);
    return jsonResponse(
      {
        success: true,
        campaign: campaignSummary(meta),
        metrics: {
          today: { ...today, cpl: cplToday },
          last_7d: { ...last7, cpl: cpl7 },
          last_30d: { ...last30, cpl: cpl30 },
        },
        ads,
        anomalies: findAnomalies(signals),
        recommendations: recommend(signals, ads),
      },
      200,
    );
  } catch (err: any) {
    console.error("[fb-campaign-analyze]", err);
    return jsonResponse({ error: String(err?.message || err) }, 500);
  }
}
