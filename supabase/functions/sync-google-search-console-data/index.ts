import type { TablesInsert } from "../_shared/database.types.ts";
import { corsHeaders, refused } from "./refused.ts";
import { getObject, getString } from "../_shared/provider-json.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fireIntegrationAlert } from "../_shared/fireIntegrationAlert.ts";
import { withGoogleTokens } from "../_shared/google-oauth/integration-tokens.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import {
  isSyncRefusal,
  readSyncCaller,
  readSyncIntegration,
  readSyncTable,
  SYNC_DENIED,
} from "./sync-access.ts";
import { refreshGoogleAccessToken } from "../_shared/google-oauth/refresh-access-token.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { tableId, startDate, endDate } = await req.json();

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const caller = await readSyncCaller(
      serviceClient(),
      req.headers.get("Authorization"),
    );
    if (isSyncRefusal(caller)) {
      return refused(caller);
    }

    const table = await readSyncTable(serviceClient(), caller, tableId);
    if (!table) {
      return refused(SYNC_DENIED);
    }

    const settings = getObject(table.integration_settings);
    // Support both camelCase and snake_case keys
    const integrationId =
      getString(settings, "integration_id") ||
      getString(settings, "integrationId");
    const siteUrl =
      getString(settings, "site_url") || getString(settings, "siteUrl");

    if (!integrationId || !siteUrl) {
      throw new Error("Missing integration settings");
    }

    const storedIntegration = await readSyncIntegration(
      serviceClient(),
      caller,
      table.tenant_id,
      integrationId,
    );
    if (!storedIntegration) {
      return refused(SYNC_DENIED);
    }

    const [integration] = await withGoogleTokens(serviceClient(), [
      storedIntegration,
    ]);

    let accessToken = integration.api_key;
    const integrationSettings = getObject(integration.settings);
    const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
    const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");

    // Refresh token if needed
    const storedExpiresAt = integrationSettings?.expires_at;
    if (
      (typeof storedExpiresAt === "string" ||
        typeof storedExpiresAt === "number") &&
      storedExpiresAt &&
      new Date(storedExpiresAt) < new Date()
    ) {
      const refreshResponse = await refreshGoogleAccessToken(
        { clientId: clientId!, clientSecret: clientSecret! },
        getString(integrationSettings, "refresh_token") || "",
      );

      const refreshData = refreshResponse.data;

      if (refreshData.access_token) {
        accessToken = refreshData.access_token;
        const newExpiresAt = new Date(
          Date.now() + Number(refreshData.expires_in) * 1000,
        ).toISOString();

        await supabase
          .from("tenant_integrations")
          .update({
            api_key: accessToken,
            settings: { ...integrationSettings, expires_at: newExpiresAt },
          })
          .eq("id", integration.id);
      } else {
        // Token refresh failed → fire integration_disconnected
        await fireIntegrationAlert({
          tenant_id: integration.tenant_id,
          provider: "gsc",
          alert_type: "disconnected",
          account_id: siteUrl,
          account_name: siteUrl,
          reason: refreshData.error || "invalid_grant",
        });
        throw new Error(
          `Failed to refresh GSC token: ${refreshData.error || "unknown"}`,
        );
      }
    }

    // Fetch Search Console data - Query Performance
    const searchRequest = {
      startDate: startDate,
      endDate: endDate,
      dimensions: ["date", "query", "page"],
      rowLimit: 25000,
    };

    const searchResponse = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(searchRequest),
      },
    );

    const searchData = await searchResponse.json();

    if (searchData.error) {
      throw new Error(searchData.error.message);
    }

    // Delete existing records for this table
    await supabase.from("crm_records").delete().eq("table_id", tableId);

    // Ensure fields exist
    const fieldDefinitions = [
      { key: "date", name: "תאריך", type: "date", position: 0 },
      { key: "query", name: "מילת חיפוש", type: "text", position: 1 },
      { key: "page", name: "עמוד", type: "url", position: 2 },
      { key: "clicks", name: "קליקים", type: "number", position: 3 },
      { key: "impressions", name: "חשיפות", type: "number", position: 4 },
      { key: "ctr", name: "CTR (%)", type: "number", position: 5 },
      { key: "position", name: "מיקום ממוצע", type: "number", position: 6 },
    ];

    for (const field of fieldDefinitions) {
      await supabase.from("crm_fields").upsert(
        {
          table_id: tableId,
          key: field.key,
          name: field.name,
          type: field.type,
          position: field.position,
          is_visible: true,
          is_required: false,
          config: {},
        },
        { onConflict: "table_id,key" },
      );
    }

    // Process and insert data
    const records: Array<TablesInsert<"crm_records">> = [];

    if (searchData.rows) {
      for (const row of searchData.rows) {
        records.push({
          table_id: tableId,
          tenant_id: table.tenant_id,
          agency_id: table.agency_id,
          data: {
            date: row.keys[0],
            query: row.keys[1],
            page: row.keys[2],
            clicks: row.clicks || 0,
            impressions: row.impressions || 0,
            ctr: (row.ctr * 100).toFixed(2),
            position: row.position?.toFixed(1) || 0,
          },
        });
      }
    }

    // Insert records in batches
    const batchSize = 500;
    for (let i = 0; i < records.length; i += batchSize) {
      const batch = records.slice(i, i + batchSize);
      const { error: insertError } = await supabase
        .from("crm_records")
        .insert(batch);

      if (insertError) {
        console.error("Error inserting batch:", insertError);
        throw insertError;
      }
    }

    // Update last sync timestamp
    await supabase
      .from("crm_tables")
      .update({
        integration_settings: {
          ...settings,
          last_sync_at: new Date().toISOString(),
        },
      })
      .eq("id", tableId);

    return new Response(
      JSON.stringify({ success: true, records_synced: records.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("Sync error:", error);
    return new Response(
      JSON.stringify({ error: getString(error, "message") || String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
