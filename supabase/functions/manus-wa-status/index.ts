import { corsHeaders, jsonStatus } from "./response.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { syncManusGroupsForTenant } from "../_shared/manus-wa-sync-groups-core.mjs";
import {
  readManusSettings,
  mergeManusSettings,
  readGatewayResponse,
  parseJsonOrRaw,
} from "../_shared/manus/contracts.ts";
import { lineGatewayUrl } from "../_shared/wa-gateway/line-gateway-url.ts";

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
      return jsonStatus({ error: "Unauthorized" }, 401);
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
        return jsonStatus({ error: "אין הרשאה לטננט זה" }, 403);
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
        return jsonStatus({ error: "לא נמצא חיבור Manus פעיל לטננט" }, 404);
      }

      const result = await syncManusGroupsForTenant(supabaseSvc, integrations);
      if (!result.success) {
        return jsonStatus(result, 502);
      }
      return jsonStatus(result);
    }

    const { instanceId, apiKey, integrationId } = body;
    let realInstanceId: string | undefined = instanceId;
    let realApiKey = apiKey;
    let lineSettings: unknown;

    if (!realApiKey && integrationId) {
      const { data: integ } = await supabase
        .from("tenant_integrations")
        .select("api_key, settings")
        .eq("id", integrationId)
        .maybeSingle();
      if (integ) {
        [realApiKey, lineSettings] = [integ.api_key, integ.settings];
        realInstanceId =
          readManusSettings(integ.settings).instance_id || realInstanceId;
      }
    }

    if (!realInstanceId || !realApiKey) {
      return jsonStatus({ error: "Missing instanceId or apiKey" }, 400);
    }

    const res = await fetch(
      `${lineGatewayUrl(lineSettings)}/api/v1/instances/${realInstanceId}/status`,
      {
        headers: { "X-Api-Key": realApiKey },
      },
    );

    const text = await res.text();
    const data = parseJsonOrRaw(text);
    const dataObject = readGatewayResponse(data);

    if (!res.ok) {
      return jsonStatus(
        {
          error: "Gateway error",
          status: res.status,
          details: data,
        },
        res.status,
      );
    }

    // Persist status + phone_number to settings if integrationId provided
    if (integrationId && dataObject?.success) {
      const supabaseSvc = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      );
      const { data: cur } = await supabaseSvc
        .from("tenant_integrations")
        .select("settings")
        .eq("id", integrationId)
        .maybeSingle();
      const merged = mergeManusSettings(cur?.settings, {
        status: dataObject.status,
        phone_number: dataObject.phoneNumber,
      });
      await supabaseSvc
        .from("tenant_integrations")
        .update({ settings: merged })
        .eq("id", integrationId);
    }

    return jsonStatus(data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    console.error("manus-wa-status error:", msg);
    return jsonStatus({ error: msg }, 500);
  }
});
