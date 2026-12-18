import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { type AhrefsConfig, isReportsBacked, resolveConfig } from "./config.ts";
import { syncFromSiteExplorer } from "./live/sync-live.ts";
import { syncFromReports } from "./reports/sync-reports.ts";
import { corsHeaders, json } from "./responses.ts";
import { maySyncTable } from "./table-access.ts";

/**
 * The service client and the caller's active organization, or the answer
 * that refuses the caller.
 */
async function callerTenant(
  req: Request,
  supabaseUrl: string,
  supabaseServiceKey: string,
): Promise<
  { supabase: DbClient; tenantId: string; userId: string } | Response
> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return json({ error: "No authorization header" }, 401);
  }
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  const anonClient = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: userError,
  } = await anonClient.auth.getUser();
  if (userError || !user) {
    return json({ error: "Unauthorized" }, 401);
  }
  const { data: activeTenant } = await supabase
    .from("user_active_tenant")
    .select("tenant_id")
    .eq("user_id", user.id)
    .single();
  const tenantId = activeTenant?.tenant_id;
  if (!tenantId) {
    return json({ error: "No active tenant" }, 400);
  }
  return { supabase, tenantId, userId: user.id };
}

/**
 * Syncs a CRM table from Ahrefs: reports-backed SEO tables from the stored
 * ahrefs_reports, every other table live from a Site Explorer report.
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ahrefsApiKey = Deno.env.get("AHREFS_API_KEY");
    if (!ahrefsApiKey) {
      return json({ error: "Ahrefs API key not configured" }, 400);
    }
    const caller = await callerTenant(req, supabaseUrl, supabaseServiceKey);
    if (caller instanceof Response) {
      return caller;
    }
    const { supabase, userId } = caller;

    const body = await req.json();
    let { tableId } = body as { tableId: string };
    const { config } = body as { config?: AhrefsConfig };
    // Accept snake_case as well
    if (!tableId && body.table_id) {
      tableId = body.table_id;
    }
    if (!tableId) {
      return json({ error: "Missing tableId" }, 400);
    }

    const { data: tableRow, error: tableError } = await supabase
      .from("crm_tables")
      .select("tenant_id, client_id, integration_settings")
      .eq("id", tableId)
      .single();
    // A table of an organization the caller is not in looks like an unknown one.
    if (
      tableError ||
      !tableRow ||
      !(await maySyncTable(supabase, tableRow.tenant_id, userId))
    ) {
      return json({ error: "CRM table not found" }, 404);
    }

    const settings: any = tableRow.integration_settings || {};
    const resolved = resolveConfig(config, settings);
    const reportsBacked = isReportsBacked(settings);
    if (!resolved.target && !reportsBacked) {
      return json(
        {
          error:
            "Missing target domain (set targetDomain in integration_settings)",
        },
        400,
      );
    }
    return reportsBacked
      ? await syncFromReports(supabase, tableId, tableRow, settings, resolved)
      : await syncFromSiteExplorer(
          supabase,
          tableId,
          tableRow.tenant_id,
          resolved,
          ahrefsApiKey,
        );
  } catch (error) {
    console.error("Error in sync-ahrefs-data:", error);
    return json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}
