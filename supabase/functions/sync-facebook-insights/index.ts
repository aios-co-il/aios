import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import {
  buildAllLevelInsightRecords,
  buildCampaignOptimizationGoalMap,
  buildResultLeadTypeMaps,
  buildResultMetricMaps,
  type CampaignStatus,
  type InsightRecord,
  FB_INSIGHTS_FIELD_KEYS,
  FB_INSIGHTS_FIELD_NAMES,
  FB_INSIGHTS_FIELD_TYPES,
  latestCampaignUpdatedTime,
} from "../_shared/fbInsights.ts";
import { fetchLastMetaCampaignActivity } from "../_shared/fb-insights/lastActivity.ts";
import {
  buildDestinationTypeMaps,
  fetchAdsets,
} from "../_shared/fb-insights/adsets.ts";
import { toDateString } from "../_shared/report-sync-window.ts";
import { resolveManualSyncWindow } from "../_shared/ads-sync/requested-window.ts";
import { isWriteSuccess } from "../_shared/ads-sync/outcome.ts";
import { redactSyncError } from "../_shared/ads-sync/redact.ts";
import { syncRunBody } from "../_shared/ads-sync/run-response.ts";
import {
  failedRunRecorder,
  saveSyncRun,
} from "../_shared/ads-sync/save-run.ts";
import { syncAdsWindow } from "../_shared/ads-sync/write-window.ts";

const SOURCE = "sync-facebook-insights";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Set once the table is known, so an unexpected error is recorded as a failed run.
  let recordFailure: ((message: string) => Promise<void>) | null = null;
  try {
    // Allow service-role internal calls (Carmen / cron) to bypass user auth —
    // mirrors sync-google-ads-data. Requires x-internal-cron: true AND service bearer.
    const isInternalCron = req.headers.get("x-internal-cron") === "true";
    const authHeader = req.headers.get("Authorization") || "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const hasServiceRole =
      !!serviceRoleKey && authHeader === `Bearer ${serviceRoleKey}`;

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    let supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization")! },
        },
      },
    );

    let user: { id: string | null };
    if (isInternalCron && hasServiceRole) {
      user = { id: null };
      supabase = supabaseAdmin;
    } else {
      const {
        data: { user: authedUser },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !authedUser) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      user = authedUser;
    }

    const requestBody = await req.json();
    const { table_id } = requestBody;

    if (!table_id) {
      return new Response(JSON.stringify({ error: "table_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // User-path: verify the caller has a tenant. Internal Carmen/cron uses service role
    // and relies on table lookup + service-role writes (same as sync-google-ads-data).
    if (!isInternalCron || !hasServiceRole) {
      const { data: tenantId } = await supabase.rpc("get_user_tenant_id", {
        _user_id: user.id,
      });
      if (!tenantId) {
        return new Response(JSON.stringify({ error: "No tenant found" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Get table with integration settings - let RLS handle access control
    // (service-role for internal calls bypasses RLS).
    const { data: table, error: tableError } = await supabase
      .from("crm_tables")
      .select("*")
      .eq("id", table_id)
      .maybeSingle();

    if (tableError || !table) {
      console.error("Table lookup error:", tableError, "table_id:", table_id);
      return new Response(JSON.stringify({ error: "Table not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use the table's tenant_id for subsequent operations
    const tableTenantId = table.tenant_id;

    if (table.integration_type !== "facebook_insights") {
      return new Response(
        JSON.stringify({ error: "Table is not a Facebook Insights table" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const settings = table.integration_settings || {};
    // Graph API requires the act_ prefix; tolerate rows saved with the bare number.
    const rawAdAccountId = settings.ad_account_id;
    const adAccountId =
      rawAdAccountId && !String(rawAdAccountId).startsWith("act_")
        ? `act_${rawAdAccountId}`
        : rawAdAccountId;
    const dateRange = settings.date_range || "last_30_days";

    if (!adAccountId) {
      return new Response(
        JSON.stringify({ error: "No ad account configured" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Prefer the connection stored on the table (Anna/Yuval/David), then org-visible, then any active FB token.
    const storedIntegrationId =
      settings.integration_id || settings.integrationId || null;
    let integration: {
      api_key?: string | null;
      shared_from_integration_id?: string | null;
    } | null = null;

    if (storedIntegrationId) {
      const { data: stored } = await supabase
        .from("tenant_integrations")
        .select("api_key, shared_from_integration_id")
        .eq("id", storedIntegrationId)
        .in("integration_type", ["facebook", "facebook_lead_ads"])
        .eq("is_active", true)
        .maybeSingle();
      integration = stored;
    }

    if (!integration?.api_key) {
      const { data: orgIntegration } = await supabase
        .from("tenant_integrations")
        .select("api_key, shared_from_integration_id")
        .eq("tenant_id", tableTenantId)
        .in("integration_type", ["facebook", "facebook_lead_ads"])
        .eq("is_active", true)
        .in("connection_visibility", ["org", "private"])
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      integration = orgIntegration;
    }

    if (!integration?.api_key) {
      const { data: fallback } = await supabase
        .from("tenant_integrations")
        .select("api_key, shared_from_integration_id")
        .eq("tenant_id", tableTenantId)
        .in("integration_type", ["facebook", "facebook_lead_ads"])
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      integration = fallback;
    }

    // If this is a shared integration, fetch the source integration's token
    if (integration?.shared_from_integration_id && !integration?.api_key) {
      const { data: sourceIntegration } = await supabase
        .from("tenant_integrations")
        .select("api_key")
        .eq("id", integration.shared_from_integration_id)
        .eq("is_active", true)
        .maybeSingle();

      if (sourceIntegration?.api_key) {
        integration = { ...integration, api_key: sourceIntegration.api_key };
      }
    }

    if (!integration?.api_key) {
      return new Response(
        JSON.stringify({ error: "Facebook not configured" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const accessToken = integration.api_key;
    const run = { tableId: table_id, tenantId: tableTenantId };
    recordFailure = failedRunRecorder(supabase, {
      ...run,
      source: SOURCE,
      fallbackSettings: settings,
    });

    // Calculate date range
    const now = new Date();
    let since: Date;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let until = new Date(today);

    switch (dateRange) {
      case "today":
        since = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case "yesterday":
        since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        until = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        break;
      case "this_week": {
        const dayOfWeek = now.getDay();
        since = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - dayOfWeek,
        );
        break;
      }
      case "last_week": {
        const dow = now.getDay();
        const startOfThisWeek = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - dow,
        );
        since = new Date(startOfThisWeek);
        since.setDate(startOfThisWeek.getDate() - 7);
        until = new Date(startOfThisWeek);
        until.setDate(startOfThisWeek.getDate() - 1);
        break;
      }
      case "last_7_days":
        since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
        until = today;
        break;
      case "last_14_days":
        since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 14);
        until = today;
        break;
      case "this_month":
        since = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case "last_30_days":
        since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);
        until = today;
        break;
      case "last_60_days":
        since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 60);
        until = today;
        break;
      case "last_90_days":
        since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 90);
        until = today;
        break;
      case "last_120_days":
        since = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - 120,
        );
        until = today;
        break;
      case "last_180_days":
        since = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - 180,
        );
        until = today;
        break;
      case "last_365_days":
        since = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - 365,
        );
        until = today;
        break;
      default:
        since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);
        until = today;
    }

    // A body window (the report screen's range, 30 days per request) is fetched as
    // given; without one, `date_range` is widened to the legacy 120-day pull.
    const resolvedWindow = resolveManualSyncWindow(requestBody, {
      configured: {
        startDate: toDateString(since),
        endDate: toDateString(until),
      },
      internal: isInternalCron && hasServiceRole,
      now,
    });
    if (!resolvedWindow.ok) {
      console.warn(
        `[sync-facebook-insights] rejected window for ${table_id}: ${resolvedWindow.error}`,
      );
      return new Response(JSON.stringify({ error: resolvedWindow.error }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const syncWindow = resolvedWindow.window;
    const sinceStr = syncWindow.startDate;
    const untilStr = syncWindow.endDate;

    // First, fetch campaign statuses to detect real blocks
    const campaignsUrl = `https://graph.facebook.com/v21.0/${adAccountId}/campaigns?fields=id,name,effective_status,configured_status,objective,updated_time&limit=500&access_token=${accessToken}`;
    const campaignsResponse = await fetch(campaignsUrl);
    const campaignsData = await campaignsResponse.json();

    const campaignStatuses: Record<string, CampaignStatus> = {};
    if (campaignsData.data) {
      for (const campaign of campaignsData.data) {
        campaignStatuses[campaign.id] = {
          id: campaign.id,
          name: campaign.name,
          effective_status: campaign.effective_status,
          configured_status: campaign.configured_status,
          objective: campaign.objective || null,
          updated_time: campaign.updated_time || null,
        };
      }
    }

    // Fetch ad sets' promoted_object so we know the EXACT event each campaign is
    // optimized for (its "Result" in Ads Manager) — e.g. the custom pixel event
    // "NewLead" rather than the broad fb_pixel_lead — keeping leads from inflating.
    const adsets = await fetchAdsets(
      adAccountId,
      accessToken,
      "sync-facebook-insights",
    );
    const campaignObjectives: Record<string, string | null | undefined> = {};
    for (const c of Object.values(campaignStatuses)) {
      campaignObjectives[c.id] = c.objective;
    }
    const resultLeadTypes = buildResultLeadTypeMaps(adsets, campaignObjectives);
    const optimizationGoals = buildCampaignOptimizationGoalMap(adsets);
    const resultMetrics = buildResultMetricMaps(adsets);
    const destinationTypes = buildDestinationTypeMaps(adsets);

    // Also fetch ad account status
    const accountUrl = `https://graph.facebook.com/v21.0/${adAccountId}?fields=account_status,disable_reason,name&access_token=${accessToken}`;
    const accountResponse = await fetch(accountUrl);
    const accountData = await accountResponse.json();

    let accountStatus = "active";
    let accountDisableReason = null;
    if (accountData.account_status) {
      // account_status: 1=Active, 2=Disabled, 3=Unsettled, 7=Pending Risk Review, 9=Pending Settlement, 101=Closed
      const statusMap: Record<number, string> = {
        1: "active",
        2: "disabled",
        3: "unsettled",
        7: "pending_risk_review",
        9: "pending_settlement",
        101: "closed",
      };
      accountStatus =
        statusMap[accountData.account_status] ||
        `unknown_${accountData.account_status}`;
      accountDisableReason = accountData.disable_reason || null;
    }

    console.log(
      `[sync-facebook-insights] Fetching campaign/adset/ad insights from FB`,
    );

    const {
      records: insights,
      levelCounts,
      levelErrors,
    } = await buildAllLevelInsightRecords(
      adAccountId,
      sinceStr,
      untilStr,
      accessToken,
      campaignStatuses,
      resultLeadTypes,
      optimizationGoals,
      resultMetrics,
      destinationTypes,
    );

    console.log(
      `[sync-facebook-insights] Got ${insights.length} insight rows from FB`,
      levelCounts,
    );

    // Make sure fields exist for Facebook Insights table (shared schema)
    const fieldKeys = FB_INSIGHTS_FIELD_KEYS;
    const fieldNames = FB_INSIGHTS_FIELD_NAMES;
    const fieldTypes = FB_INSIGHTS_FIELD_TYPES;

    // Bulk-ensure fields exist: one read for all keys, one insert for the missing ones.
    const { data: existingFields } = await supabase
      .from("crm_fields")
      .select("key")
      .eq("table_id", table_id);
    const existingFieldKeys = new Set(
      (existingFields || []).map((f: any) => f.key),
    );
    const fieldsToInsert = fieldKeys
      .map((key, i) => ({
        table_id,
        key,
        name: fieldNames[i],
        type: fieldTypes[i],
        position: i,
      }))
      .filter((f) => !existingFieldKeys.has(f.key));
    if (fieldsToInsert.length > 0) {
      await supabase.from("crm_fields").insert(fieldsToInsert);
    }

    // Delete old fields that are no longer needed (date_start, date_stop, landing_page_views)
    await supabase
      .from("crm_fields")
      .delete()
      .eq("table_id", table_id)
      .in("key", ["date_start", "date_stop", "landing_page_views"]);

    // What may be replaced, and why the delete is table_id-only: see syncAdsWindow.
    const outcome = await syncAdsWindow(
      { deleteClient: supabaseAdmin, insertClient: supabase },
      {
        tableId: table_id,
        tenantId: tableTenantId,
        createdBy: user.id || null,
        window: syncWindow,
        records: insights,
        levelCounts,
        levelErrors,
        source: SOURCE,
      },
    );

    const lastCampaignUpdatedAt = latestCampaignUpdatedTime(campaignStatuses);
    const lastMetaActivity = await fetchLastMetaCampaignActivity(
      accessToken,
      adAccountId,
    );

    // Account status always; last_sync_at only after a successful write (saveSyncRun).
    const { lastSyncAt } = await saveSyncRun(supabase, run, {
      outcome,
      catchup: !resolvedWindow.stampsLastSync,
      fallbackSettings: settings,
      settingsPatch: {
        ...(isWriteSuccess(outcome.status)
          ? { last_insights_until: latestInsightsUntil(settings, untilStr) }
          : {}),
        last_campaign_updated_at: lastCampaignUpdatedAt,
        last_meta_activity: lastMetaActivity,
        account_status: accountStatus,
        account_disable_reason: accountDisableReason,
      },
    });

    const { body, status } = syncRunBody(outcome, lastSyncAt, {
      by_level: levelCounts,
      account_status: accountStatus,
    });
    return new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Error in sync-facebook-insights:", error);
    await recordFailure?.(
      error instanceof Error ? error.message : String(error),
    );
    // Upstream errors can print the request URL, Meta access token included.
    return new Response(
      JSON.stringify({ error: redactSyncError(error?.message ?? error) }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});

/**
 * An explicit window can end in the past (an older 30-day piece), so the
 * marker only moves forward.
 */
function latestInsightsUntil(
  settings: { last_insights_until?: unknown },
  untilStr: string,
): string {
  const previous = settings.last_insights_until;
  return typeof previous === "string" && previous > untilStr
    ? previous
    : untilStr;
}
