// Share an automation as a read-only mirror to other tenants. (The function
// keeps the name "clone-automation-to-tenant" for existing UI callers.) The
// automation itself stays in the source tenant, so only one trigger fires.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

import { memberTenants, sourceAccess } from "./access.ts";
import { resolveCaller } from "./caller.ts";
import { corsHeaders, json } from "./respond.ts";
import { shareToTargets } from "./share.ts";

/** The share request's automation id and target tenants. */
async function readBody(
  req: Request,
): Promise<{ automationId: string; targetTenantIds: Array<string> }> {
  const body = await req.json().catch(() => ({}));
  const automationId: string = body?.automation_id;
  const targetTenantIds: Array<string> = Array.isArray(body?.target_tenant_ids)
    ? body.target_tenant_ids
    : [];
  return { automationId, targetTenantIds };
}

async function share(req: Request): Promise<Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("authorization");
  if (!authHeader) {
    return json({ error: "Missing authorization header" }, 401);
  }
  const admin = createClient(supabaseUrl, serviceRoleKey);
  const caller = await resolveCaller(authHeader, admin);
  if ("refused" in caller) {
    return caller.refused;
  }
  const { user } = caller;

  const { automationId, targetTenantIds } = await readBody(req);
  if (!automationId || targetTenantIds.length === 0) {
    return json(
      { error: "automation_id and target_tenant_ids are required" },
      400,
    );
  }

  const { data: source, error: srcErr } = await admin
    .from("automations")
    .select("id, tenant_id, name")
    .eq("id", automationId)
    .maybeSingle();
  if (srcErr || !source) {
    return json({ error: "Source automation not found" }, 404);
  }

  const access = await sourceAccess(admin, user.id, source.tenant_id);
  if (!access.hasSourceAdmin) {
    return json({ error: "No permission on source automation" }, 403);
  }
  const memberTenantIds = await memberTenants(admin, user.id);

  const results = await shareToTargets(
    {
      admin,
      automationId: source.id,
      sourceTenantId: source.tenant_id,
      userId: user.id,
      isSuperAdmin: access.isSuperAdmin,
      memberTenantIds,
    },
    targetTenantIds,
  );
  return json({ results }, 200);
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await share(req);
  } catch (error: any) {
    console.error("share-automation error:", error);
    return json({ error: error?.message || "Internal error" }, 500);
  }
}
