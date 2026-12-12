import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { syncTenant } from "./caller/tenant.ts";
import { callerUser } from "./caller/user.ts";
import { corsHeaders } from "./cors.ts";
import { json } from "./responses.ts";
import { clientsInScope } from "./sync/clients.ts";
import { matchClients } from "./sync/match-clients.ts";
import { matchLeads } from "./sync/match-leads.ts";
import { loadSubscribers } from "./sync/subscribers.ts";

/**
 * Links the tenant's clients and leads to ManyChat subscribers found in chat
 * messages, by phone. Body: optional tenantId (else the user's default).
 */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Missing authorization header" }, 401);
    }
    const { tenantId: requestedTenantId } = await req.json().catch(() => ({}));
    const user = await callerUser(supabaseUrl, supabaseAnonKey, authHeader);
    if (user instanceof Response) {
      return user;
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const tenantId = await syncTenant(supabase, user.id, requestedTenantId);
    if (tenantId instanceof Response) {
      return tenantId;
    }
    const clients = await clientsInScope(supabase, tenantId);
    if (clients instanceof Response) {
      return clients;
    }
    const clientsNeedingSync =
      clients?.filter((c) => !c.manychat_subscriber_id) || [];
    // Only the tenant's own messages and those of the tenants owning its
    // clients (shared agencies) may supply subscriber ids.
    const tenantIds = [
      ...new Set([tenantId, ...(clients ?? []).map((c) => c.tenant_id)]),
    ];
    const subscribersMap = await loadSubscribers(supabase, tenantIds);
    if (subscribersMap instanceof Response) {
      return subscribersMap;
    }

    const { clientsMatched, notMatched } = await matchClients(
      supabase,
      clientsNeedingSync,
      subscribersMap,
      tenantIds,
    );
    const alreadySynced =
      clients?.filter((c) => c.manychat_subscriber_id).length || 0;
    const { leadsMatched, leadsChecked } = await matchLeads(
      supabase,
      tenantId,
      subscribersMap,
    );
    return json({
      success: true,
      clientsMatched,
      leadsMatched,
      notMatched,
      alreadySynced,
      totalClientsChecked: clientsNeedingSync?.length || 0,
      totalLeadsChecked: leadsChecked,
    });
  } catch (error) {
    console.error("💥 Unexpected error:", error);
    return json({ error: "Internal server error" }, 500);
  }
}
