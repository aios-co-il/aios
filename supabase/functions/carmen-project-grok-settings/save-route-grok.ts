import { DEFAULT_GROK_HMAC_HEADER } from "../_shared/agent-channel/grok-webhook.ts";
import type { serviceClient } from "../_shared/supabase-clients.ts";
import { HttpError } from "./auth.ts";
import { type GrokPatch, validateGrokPatch } from "./grok-patch.ts";

/** Saves Grok destination columns and Vault secret for one project route. */
export async function saveRouteGrok(
  sb: ReturnType<typeof serviceClient>,
  userId: string,
  tenantId: string,
  routeId: string,
  patch: GrokPatch,
): Promise<void> {
  validateGrokPatch(patch);
  const route = await sb
    .from("carmen_project_routes")
    .select("id, tenant_id, owner_user_id")
    .eq("id", routeId)
    .eq("tenant_id", tenantId)
    .eq("owner_user_id", userId)
    .maybeSingle();
  if (route.error || !route.data) {
    throw new HttpError(404, "Project route not found");
  }

  if (!patch.url) {
    await sb.rpc("carmen_project_route_grok_secret_delete", {
      p_route_id: routeId,
    });
    const { error } = await sb
      .from("carmen_project_routes")
      .update({
        grok_webhook_url: null,
        grok_webhook_auth: null,
        grok_webhook_signature_header: null,
      })
      .eq("id", routeId)
      .eq("tenant_id", tenantId);
    if (error) {
      throw new HttpError(500, error.message);
    }
    return;
  }

  const header =
    patch.auth === "hmac"
      ? patch.signatureHeader || DEFAULT_GROK_HMAC_HEADER
      : null;

  const { error: upErr } = await sb
    .from("carmen_project_routes")
    .update({
      grok_webhook_url: patch.url,
      grok_webhook_auth: patch.auth,
      grok_webhook_signature_header: header,
    })
    .eq("id", routeId)
    .eq("tenant_id", tenantId);
  if (upErr) {
    throw new HttpError(500, upErr.message);
  }

  if (patch.clearSecret) {
    await sb.rpc("carmen_project_route_grok_secret_delete", {
      p_route_id: routeId,
    });
    return;
  }
  if (patch.secret) {
    const { error } = await sb.rpc("carmen_project_route_grok_secret_set", {
      p_route_id: routeId,
      p_secret: patch.secret,
    });
    if (error) {
      throw new HttpError(500, error.message);
    }
    return;
  }
  const { data: last4 } = await sb
    .from("carmen_project_routes")
    .select("grok_webhook_secret_last4")
    .eq("tenant_id", tenantId)
    .eq("id", routeId)
    .maybeSingle();
  if (!last4?.grok_webhook_secret_last4) {
    throw new HttpError(400, "Paste the webhook secret to save");
  }
}
