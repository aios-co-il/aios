import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import {
  mergeManusSettings,
  type readGatewayResponse,
} from "../_shared/manus/contracts.ts";

/** Persist the same gateway status fields while retaining unrelated stored settings. */
export async function persistGatewayStatus(
  integrationId: string,
  status: ReturnType<typeof readGatewayResponse>,
) {
  const supabaseSvc = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  let query = supabaseSvc
    .from("tenant_integrations")
    .select("id, tenant_id, api_key, settings, display_name, instance_id")
    .eq("tenant_id", body.tenantId)
    .eq("integration_type", "manus_wa")
    .eq("is_active", true);
  if (body.integrationId) {
    query = query.eq("id", body.integrationId);
  }

  const { data: integrations, error: integErr } = await query;
  if (integErr) {
    throw integErr;
  }
  if (!integrations?.length) {
    return new Response(
      JSON.stringify({ error: "לא נמצא חיבור Manus פעיל לטננט" }),
      {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const result = await syncManusGroupsForTenant(supabaseSvc, integrations);
  if (!result.success) {
    return new Response(JSON.stringify(result), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify(result), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
