import { serviceClient } from "../_shared/supabase-clients.ts";
import { lineForCaller } from "./line-access.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { syncManusGroupsForTenant } from "../_shared/manus-wa-sync-groups-core.mjs";
import { lineGatewayUrl } from "../_shared/wa-gateway/line-gateway-url.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false },
      },
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claims } = await supabase.auth.getClaims(token);
    if (!claims?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json()) as {
      instanceId?: string;
      apiKey?: string;
      integrationId?: string;
      tenantId?: string;
      syncGroups?: boolean;
    };

    if (body.syncGroups && body.tenantId) {
      const { data: membership, error: memberErr } = await supabase
        .from("tenant_users")
        .select("tenant_id")
        .eq("tenant_id", body.tenantId)
        .limit(1);
      if (memberErr) {
        throw memberErr;
      }
      if (!membership?.length) {
        return new Response(JSON.stringify({ error: "אין הרשאה לטננט זה" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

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

    const { instanceId, apiKey, integrationId } = body;
    // A named line is read with its own key, never the body's, so a caller cannot record another instance's status on it.
    const line = integrationId
      ? await lineForCaller(serviceClient(), claims.claims.sub, integrationId)
      : null;
    if (integrationId && !line) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const realInstanceId =
      (line?.settings?.instance_id as string) || instanceId;
    const realApiKey = line ? line.api_key : apiKey;
    const lineSettings = line?.settings;

    if (!realInstanceId || !realApiKey) {
      return new Response(
        JSON.stringify({ error: "Missing instanceId or apiKey" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const res = await fetch(
      `${lineGatewayUrl(lineSettings)}/api/v1/instances/${realInstanceId}/status`,
      {
        headers: { "X-Api-Key": realApiKey },
      },
    );

    const text = await res.text();
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }

    if (!res.ok) {
      return new Response(
        JSON.stringify({
          error: "Gateway error",
          status: res.status,
          details: data,
        }),
        {
          status: res.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Persist status + phone_number to settings if integrationId provided
    if (line && data?.success) {
      const supabaseSvc = serviceClient();
      const { data: cur } = await supabaseSvc
        .from("tenant_integrations")
        .select("settings")
        .eq("id", line.id)
        .eq("tenant_id", line.tenant_id)
        .maybeSingle();
      const merged = {
        ...((cur?.settings as any) || {}),
        status: data.status,
        phone_number: data.phoneNumber,
      };
      await supabaseSvc
        .from("tenant_integrations")
        .update({ settings: merged })
        .eq("id", line.id)
        .eq("tenant_id", line.tenant_id);
    }

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    console.error("manus-wa-status error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
