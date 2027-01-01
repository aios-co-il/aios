/**
 * Imports clients from a Google Sheet into the caller's tenant: one clients
 * row per sheet row with a name and an agency id.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { collectClients, toClientRow } from "./client-rows.ts";
import { defaultAgencyId } from "./default-agency.ts";
import { corsHeaders, respond } from "./respond.ts";
import { fetchSheetRows } from "./sheet-values.ts";

/** Answers one import request. */
export async function handleImportClients(req: Request): Promise<Response> {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { sheetId, range } = await req.json();

    if (!sheetId) {
      throw new Error("Sheet ID is required");
    }

    const tenantId = await callerTenantId(req);

    const googleApiKey = Deno.env.get("GOOGLE_API_KEY");
    if (!googleApiKey) {
      throw new Error("Google API key not configured");
    }

    const rows = await fetchSheetRows(sheetId, range, googleApiKey);
    if (!rows || rows.length === 0) {
      throw new Error("No data found in the sheet");
    }

    // First row is headers
    const headers = rows[0].map((h: string) => h.toLowerCase().trim());

    // Create service role client for inserting
    const serviceClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { clients, errors } = collectClients(
      headers,
      rows.slice(1),
      await defaultAgencyId(serviceClient, tenantId),
    );

    // Insert clients into database with tenant_id
    const { data, error } = await serviceClient
      .from("clients")
      .insert(clients.map((c) => toClientRow(c, tenantId)))
      .select();

    if (error) {
      console.error("Database error:", error);
      throw error;
    }

    return respond({ success: true, imported: data?.length || 0, errors });
  } catch (error) {
    console.error("Error in import-clients-from-sheets:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return respond({ success: false, error: errorMessage }, 400);
  }
}

/** The signed-in caller's tenant, read with the caller's own session. */
async function callerTenantId(req: Request): Promise<string> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    throw new Error("Missing authorization header");
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    { global: { headers: { Authorization: authHeader } } },
  );

  const {
    data: { user },
    error: userError,
  } = await supabaseClient.auth.getUser();
  if (userError || !user) {
    throw new Error("User not authenticated");
  }

  const { data: tenantData, error: tenantError } = await supabaseClient
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", user.id)
    .single();

  if (tenantError || !tenantData?.tenant_id) {
    throw new Error("User tenant not found");
  }
  return tenantData.tenant_id;
}
