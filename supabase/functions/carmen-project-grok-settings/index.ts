// Carmen settings → פרויקטי Claude: Grok Bot routine webhooks (Vault secrets).
// Body: { tenant_id, action, ... }
//   save_route  { route_id, grok_webhook_url?, grok_webhook_auth?, grok_webhook_signature_header?, grok_webhook_secret?, clear_grok_webhook_secret? }
//   save_owner  { grok_…, whatsapp_project_engine? }
import { corsHeaders } from "../_shared/cors.ts";
import { requireAuth } from "../_shared/security.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { parseGrokPatch } from "./grok-patch.ts";
import { saveOwnerGrok } from "./save-owner-grok.ts";
import { saveRouteGrok } from "./save-route-grok.ts";
import { HttpError, requireProjectRouteOwner } from "./auth.ts";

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
    const action = typeof body?.action === "string" ? body.action : "";
    const patch = parseGrokPatch(body ?? {});
    if (action === "save_route") {
      const routeId =
        typeof body?.route_id === "string" ? body.route_id.trim() : "";
      if (!routeId) {
        throw new HttpError(400, "route_id is required");
      }
      await saveRouteGrok(sb, auth.userId, tenantId, routeId, patch);
    } else if (action === "save_owner") {
      const engine =
        body?.whatsapp_project_engine === undefined
          ? null
          : body.whatsapp_project_engine === null ||
              body.whatsapp_project_engine === ""
            ? null
            : String(body.whatsapp_project_engine);
      await saveOwnerGrok(sb, auth.userId, tenantId, patch, engine);
    } else {
      throw new HttpError(400, `Unknown action: ${action}`);
    }
    return json(200, { ok: true });
  } catch (e) {
    if (e instanceof HttpError) {
      return json(e.status, { error: e.message });
    }
    console.error("[carmen-project-grok-settings]", e);
    return json(500, { error: "Internal error" });
  }
});

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
