/**
 * manage-manus-wa — Supabase Edge Function
 *
 * Secure proxy between Carmen (run-ai-agent) and the WhatsApp gateway of each line:
 * the Manus gateway, or the line's own `settings.gateway_url` (line-gateway.ts).
 * Authentication: uses WORKER_SECRET (shared secret) — no session cookies needed.
 *
 * Supported actions:
 *   create_instance  — Create a new WA instance in the Gateway + save to tenant_integrations
 *   get_qr_link      — Create a QR share token and return the public scan URL
 *   get_status       — Return live status of an instance
 *   send_message     — Send a text message via a specific instance (uses per-instance API key)
 *
 * Auth: requires a Supabase Bearer token; the public anon key gets 401.
 * send_message accepts this project's service-role key (run-ai-agent) or a
 * user JWT that send-auth.ts accepts, and passes the Staging outbound guard
 * (send-guard.ts). Every other action accepts the service-role key or an
 * admin of the tenant (line-admin-auth.ts). A failed integration lookup is a
 * logged 500.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { syncManusGroupsForTenant } from "../_shared/manus-wa-sync-groups-core.mjs";
import { sendAddress } from "./send-address.ts";
import { sendLineMessage } from "./send-message.ts";
// prettier-ignore
import { anonRefusal, integrationLookupFailure, lineAdminRefusal, lineRouteOrRefusal, manusSendRefusal, stagingBlockResponse } from "./send-guard.ts";
import { publicFunctionUrl } from "../_shared/public-api/url.ts";
import { gatewayAdminClient, gatewayRest } from "./line-gateway.ts";
import type { ManagedLine } from "./line-admin-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const GATEWAY_BASE =
  Deno.env.get("MANUS_GATEWAY_URL") ||
  "https://whatsappgw-pzpyrrww.manus.space";
const GATEWAY_WORKER_SECRET = Deno.env.get("MANUS_GATEWAY_WORKER_SECRET") || "";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const gatewayAdmin = gatewayAdminClient(GATEWAY_BASE, GATEWAY_WORKER_SECRET);

// ── Main handler ──────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing Authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const anon = anonRefusal(
      authHeader,
      SUPABASE_SERVICE_ROLE_KEY,
      corsHeaders,
    );
    if (anon) {
      return anon;
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { action, tenantId, integrationId, instanceId, ...rest } =
      (await req.json()) as {
        action: string;
        tenantId?: string;
        integrationId?: string;
        instanceId?: string;
        [key: string]: unknown;
      };

    if (!action) {
      return new Response(JSON.stringify({ error: "Missing action" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Fetch integration record from DB (if integrationId provided) ──────────
    let integration: ManagedLine | null = null;
    let resolvedInstanceId = instanceId;
    let resolvedApiKey: string | null = null;

    if (integrationId) {
      // prettier-ignore
      const { data, error } = await supabase.from("tenant_integrations").select("id, tenant_id, api_key, settings").eq("id", integrationId).eq("integration_type", "manus_wa").maybeSingle();
      if (error) {
        return integrationLookupFailure(integrationId, error, corsHeaders);
      }
      if (data) {
        integration = data;
        resolvedApiKey = data.api_key;
        resolvedInstanceId =
          resolvedInstanceId ||
          ((data.settings as Record<string, unknown>)?.instance_id as string);
      }
    }

    // prettier-ignore
    const adminRefusal = await lineAdminRefusal(action, { authorization: authHeader, serviceRoleKey: SUPABASE_SERVICE_ROLE_KEY, integration, requestedIntegrationId: integrationId ?? null, requestedTenantId: tenantId ?? null, requestedInstanceId: instanceId ?? null, supabase }, corsHeaders);
    if (adminRefusal) {
      return adminRefusal;
    }

    // Lines moved off Manus: REST calls go to their gateway, and the Manus admin API is not theirs.
    // prettier-ignore
    const lineResult = lineRouteOrRefusal(integration?.settings, GATEWAY_BASE, corsHeaders, integration?.id ? { integrationId: integration.id } : undefined);
    if (lineResult instanceof Response) {
      return lineResult;
    }
    const line = lineResult;

    // ── create_instance ───────────────────────────────────────────────────────
    if (action === "create_instance") {
      const { displayName, countryCode } = rest as {
        displayName?: string;
        countryCode?: string;
      };
      if (!displayName) {
        return new Response(
          JSON.stringify({ error: "displayName is required" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      if (!tenantId) {
        return new Response(JSON.stringify({ error: "tenantId is required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Generate a unique webhook secret for this instance
      const webhookSecret = crypto.randomUUID().replace(/-/g, "");
      const webhookUrl = publicFunctionUrl("manus-wa-webhook");

      // 1. Create instance in Gateway via Admin API (WORKER_SECRET authenticated)
      // The gateway files the instance under tenantId (tenant-scoped gateway).
      // prettier-ignore
      const newInstance = await gatewayAdmin("/api/admin/instances", "POST", { name: displayName, tenantId, webhookUrl, webhookSecret });

      // 2. Save to tenant_integrations
      const { data: integ, error: insertErr } = await supabase
        .from("tenant_integrations")
        .insert({
          tenant_id: tenantId,
          integration_type: "manus_wa",
          display_name: displayName,
          api_key: newInstance.apiKey,
          is_active: true,
          settings: {
            instance_id: newInstance.id,
            webhook_secret: webhookSecret,
            country_code: countryCode || "972",
            created_by_carmen: true,
          },
        })
        .select("id")
        .single();

      if (insertErr) {
        throw new Error(`Failed to save integration: ${insertErr.message}`);
      }

      return new Response(
        JSON.stringify({
          success: true,
          integrationId: integ.id,
          instanceId: newInstance.id,
          displayName,
          message: `Instance "${displayName}" created successfully. Use get_qr_link to get the QR scan URL.`,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ── get_qr_link ───────────────────────────────────────────────────────────
    if (action === "get_qr_link") {
      if (!resolvedInstanceId) {
        return new Response(
          JSON.stringify({ error: "instanceId or integrationId is required" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      if (line.own) {
        return new Response(
          JSON.stringify({
            error:
              "This line is on the AIOS WhatsApp gateway: scan its QR in the gateway screen (menu → WhatsApp gateway).",
          }),
          {
            status: 409,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      // Create QR share token via Admin API and trigger connect
      const tokenRow = await gatewayAdmin(
        `/api/admin/instances/${resolvedInstanceId}/qr-token`,
        "POST",
        { ttlHours: 2, tenantId: integration?.tenant_id ?? tenantId },
      );

      const qrUrl = `${GATEWAY_BASE}/qr/${tokenRow.token}`;

      return new Response(
        JSON.stringify({
          success: true,
          qrUrl,
          expiresAt: tokenRow.expiresAt,
          message: `QR scan link (valid 2 hours): ${qrUrl}`,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ── get_status ────────────────────────────────────────────────────────────
    if (action === "get_status") {
      if (!resolvedInstanceId) {
        return new Response(
          JSON.stringify({ error: "instanceId or integrationId is required" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      const statusData = line.own
        ? await gatewayRest(
            line.base,
            `/api/v1/instances/${resolvedInstanceId}/status`,
            "GET",
            resolvedApiKey ?? "",
          )
        : await gatewayAdmin(
            `/api/admin/instances/${resolvedInstanceId}/status?tenantId=${encodeURIComponent(integration?.tenant_id ?? tenantId ?? "")}`,
            "GET",
          );

      return new Response(
        JSON.stringify({
          success: true,
          status: statusData.status,
          phoneNumber: statusData.phoneNumber,
          name: statusData.name,
          instanceId: resolvedInstanceId,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ── sync_groups — list Carmen's Manus groups into whatsapp_groups ─────────
    if (action === "sync_groups") {
      if (!tenantId) {
        return new Response(JSON.stringify({ error: "tenantId is required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      let query = supabase
        .from("tenant_integrations")
        .select("id, tenant_id, api_key, settings, display_name, instance_id")
        .eq("tenant_id", tenantId)
        .eq("integration_type", "manus_wa")
        .eq("is_active", true);
      if (integrationId) {
        query = query.eq("id", integrationId);
      }

      const { data: integrations, error: integErr } = await query;
      if (integErr) {
        throw integErr;
      }
      if (!integrations?.length) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "לא נמצא חיבור Manus פעיל לטננט",
          }),
          {
            status: 404,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      const result = await syncManusGroupsForTenant(supabase, integrations);
      return new Response(JSON.stringify(result), {
        status: result.success ? 200 : 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── send_message ──────────────────────────────────────────────────────────
    if (action === "send_message") {
      const refused = await manusSendRefusal(
        {
          authorization: authHeader,
          serviceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
          integration,
          requestedTenantId: tenantId ?? null,
          supabase,
        },
        corsHeaders,
      );
      if (refused) {
        return refused;
      }

      const { phone, message, countryCode } = rest as {
        phone?: string;
        message?: string;
        countryCode?: string;
      };
      if (!resolvedInstanceId || !resolvedApiKey) {
        return new Response(
          JSON.stringify({ error: "integrationId (with api_key) is required" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      if (!phone || !(message || rest.file)) {
        return new Response(
          JSON.stringify({ error: "phone and message are required" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      const cc =
        ((integration?.settings as Record<string, unknown>)
          ?.country_code as string) ||
        countryCode ||
        "972";
      const normalizedPhone = sendAddress(phone, cc);

      const blocked = stagingBlockResponse(normalizedPhone, corsHeaders);
      if (blocked) {
        return blocked;
      }

      return await sendLineMessage(
        supabase,
        {
          base: line.base,
          instanceId: resolvedInstanceId,
          apiKey: resolvedApiKey,
          integration,
        },
        { to: normalizedPhone, message, file: rest.file },
        corsHeaders,
      );
    }

    return new Response(
      JSON.stringify({ error: `Unknown action: ${action}` }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[manage-manus-wa] Error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
