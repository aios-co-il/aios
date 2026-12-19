import { cdrRows } from "./cdr-query.ts";
// sync-maskyoo-cdr: pulls the tenant's recent Maskyoo calls (CDR) into
// call_logs, matched to its leads and clients, for a signed-in user.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { callerUserId } from "./caller.ts";
import { queryCdr } from "./cdr-query.ts";
import { corsHeaders, json, refusal } from "./http.ts";
import { storeCalls } from "./store-calls.ts";

/** Handles one request: preflight, then the sync. */
export async function handleSyncMaskyooCdr(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await syncCdr(req);
  } catch (error) {
    console.error("sync-maskyoo-cdr error:", error);
    return json({ error: "Internal error" }, 500);
  }
}

/** Checks the caller and settings, queries Maskyoo and stores the calls. */
async function syncCdr(req: Request): Promise<Response> {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const userId = await callerUserId(req);
  if (userId instanceof Response) {
    return userId;
  }
  const { tenant_id, days = 7 } = await req.json();
  if (!tenant_id) {
    return refusal({ error: "tenant_id required" }, 400);
  }
  // The sync reads the tenant's Maskyoo account and writes its call logs
  // with the service role, so only for a tenant the caller belongs to.
  const refused = await refuseUnlessTenantMember(
    supabase,
    tenant_id,
    userId,
    corsHeaders,
  );
  if (refused) {
    return refused;
  }

  const { data: settings } = await supabase
    .from("maskyoo_settings")
    .select("*")
    .eq("tenant_id", tenant_id)
    .eq("is_active", true)
    .maybeSingle();
  if (!settings) {
    return refusal({ error: "Maskyoo not configured" }, 422);
  }

  const answer = await queryCdr(settings, days);
  if (!answer.ok) {
    return json(
      { error: "Maskyoo CDR query failed", details: answer.data },
      502,
    );
  }
  const rows = cdrRows(answer.data);
  const { inserted, updated } = await storeCalls(supabase, tenant_id, rows);

  await supabase
    .from("maskyoo_settings")
    .update({ last_cdr_sync_at: new Date().toISOString() })
    .eq("tenant_id", tenant_id);
  return json({ success: true, total: rows.length, inserted, updated }, 200);
}
