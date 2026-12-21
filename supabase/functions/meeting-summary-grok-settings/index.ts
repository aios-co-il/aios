import { corsHeaders } from "../_shared/cors.ts";
import { requireAuth } from "../_shared/security.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import {
  HttpError,
  requireProjectRouteOwner,
} from "../carmen-project-grok-settings/auth.ts";
import { parseGrokPatch } from "../carmen-project-grok-settings/grok-patch.ts";
import { saveTenantMeetingGrok } from "./save-tenant.ts";

/** Super-admin-only Grok meeting-summary webhook settings (see tenant_meeting_summary_grok RLS). */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json(405, { error: "POST only" });
  }
  try {
    const auth = await requireAuth(req);
    if (!auth || auth.kind !== "user" || !auth.userId) {
      throw new HttpError(401, "Unauthorized");
    }
    const body = await req.json().catch(() => null);
    const tenantId =
      typeof body?.tenant_id === "string" ? body.tenant_id.trim() : "";
    if (!tenantId) {
      throw new HttpError(400, "tenant_id is required");
    }
    const sb = serviceClient();
    await requireProjectRouteOwner(sb, auth.userId, tenantId);
    const action = typeof body?.action === "string" ? body.action : "save";
    if (action === "load") {
      const { data, error } = await sb
        .from("tenant_meeting_summary_grok")
        .select(
          "enabled, fallback_minutes, grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header, grok_webhook_secret_last4",
        )
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error) {
        throw new HttpError(500, error.message);
      }
      return json(200, { ok: true, row: data });
    }
    const patch = parseGrokPatch(body ?? {});
    const enabled = body?.enabled === true;
    const fallbackRaw = body?.fallback_minutes;
    const fallbackMinutes =
      fallbackRaw === null || fallbackRaw === undefined
        ? null
        : Number(fallbackRaw);
    await saveTenantMeetingGrok(sb, tenantId, patch, enabled, fallbackMinutes);
    return json(200, { ok: true });
  } catch (e) {
    if (e instanceof HttpError) {
      return json(e.status, { error: e.message });
    }
    console.error("[meeting-summary-grok-settings]", e);
    return json(500, { error: "Internal error" });
  }
});

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
