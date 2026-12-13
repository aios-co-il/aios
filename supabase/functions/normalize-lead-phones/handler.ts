// normalize-lead-phones: a signed-in member of a tenant (or a super admin) asks to normalize the phones of a
// tenant's leads (dry run or write); the reads and writes use the service role
// and are filtered by that tenant.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { applyPhoneUpdates, planPhoneUpdates } from "./lead-phone-updates.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function normalizePhones(req: Request): Promise<Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return json({ error: "Missing authorization header" }, 401);
  }

  // Verify user
  const userClient = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();
  if (authError || !user) {
    return json({ error: "Unauthorized" }, 401);
  }

  const { tenantId, limit = 2000, dryRun = false } = await req.json();
  if (!tenantId) {
    return json({ error: "Missing tenantId" }, 400);
  }
  const refused = await refuseUnlessTenantMember(
    supabase,
    tenantId,
    user.id,
    corsHeaders,
  );
  if (refused) {
    return refused;
  }

  // Fetch leads with a phone
  const { data: leads, error: leadsError } = await supabase
    .from("leads")
    .select("id, phone")
    .eq("tenant_id", tenantId)
    .not("phone", "is", null)
    .limit(limit);
  if (leadsError) {
    return json({ error: "Failed to fetch leads", details: leadsError }, 500);
  }

  const plan = planPhoneUpdates(leads || []);
  if (!dryRun) {
    await applyPhoneUpdates(supabase, tenantId, plan.updates);
  }

  return json({
    success: true,
    tenantId,
    scanned: (leads || []).length,
    changed: plan.changedCount,
    invalid: plan.invalidCount,
    dryRun,
    sample: plan.updates.slice(0, 25),
  });
}

export async function handleNormalizePhones(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await normalizePhones(req);
  } catch (error) {
    console.error("normalize-lead-phones error:", error);
    return json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}
