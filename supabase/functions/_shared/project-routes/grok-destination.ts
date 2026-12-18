import type { DbClient } from "../supabase-clients.ts";
import {
  DEFAULT_GROK_HMAC_HEADER,
  type GrokWebhookAuth,
  type GrokWebhookAuthMode,
} from "../agent-channel/grok-webhook.ts";
import type { ProjectRoute } from "./route.ts";

export type GrokDestinationRow = {
  grok_webhook_url: string | null;
  grok_webhook_auth: string | null;
  grok_webhook_signature_header: string | null;
};

/** Whether a stored HTTPS URL is acceptable for a Grok Bot routine webhook. Pure. */
export function isAllowedGrokWebhookUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!/^https:\/\//i.test(trimmed) || trimmed.length > 2048) {
    return false;
  }
  try {
    const host = new URL(trimmed).hostname.toLowerCase();
    return host === "api2.cursor.sh" || host.endsWith(".api2.cursor.sh");
  } catch {
    return false;
  }
}

export function grokAuthOf(
  row: GrokDestinationRow,
  secret: string,
): GrokWebhookAuth | null {
  const url = row.grok_webhook_url?.trim();
  if (!url || !secret) {
    return null;
  }
  const mode = row.grok_webhook_auth as GrokWebhookAuthMode | null;
  if (mode !== "bearer" && mode !== "hmac") {
    return null;
  }
  return {
    mode,
    secret,
    signatureHeader:
      mode === "hmac"
        ? row.grok_webhook_signature_header?.trim() || DEFAULT_GROK_HMAC_HEADER
        : null,
  };
}

/** Loads the route's Grok destination when URL and Vault secret are both set. */
export async function loadRouteGrokDestination(
  sb: DbClient,
  route: Pick<ProjectRoute, "id"> & GrokDestinationRow,
): Promise<{ url: string; auth: GrokWebhookAuth } | null> {
  const url = route.grok_webhook_url?.trim();
  if (!url || !isAllowedGrokWebhookUrl(url)) {
    return null;
  }
  const { data, error } = await sb.rpc("carmen_project_route_grok_secret_get", {
    p_route_id: route.id,
  });
  if (error) {
    console.error(
      `[project-routes] grok secret read failed for ${route.id}: ${error.message}`,
    );
    return null;
  }
  const auth = grokAuthOf(route, String(data ?? ""));
  return auth ? { url, auth } : null;
}

/** Owner default Grok webhook (carmen_user_choices) for גרוק/grok on WhatsApp. */
export async function loadOwnerGrokDestination(
  sb: DbClient,
  tenantId: string,
  userId: string,
): Promise<{ url: string; auth: GrokWebhookAuth } | null> {
  const { data: row, error } = await sb
    .from("carmen_user_choices")
    .select(
      "grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header",
    )
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !row) {
    return null;
  }
  const url = row.grok_webhook_url?.trim();
  if (!url || !isAllowedGrokWebhookUrl(url)) {
    return null;
  }
  const { data: secret, error: secretErr } = await sb.rpc(
    "carmen_user_choices_grok_secret_get",
    { p_tenant_id: tenantId, p_user_id: userId },
  );
  if (secretErr) {
    console.error(
      `[project-routes] owner grok secret read failed: ${secretErr.message}`,
    );
    return null;
  }
  const auth = grokAuthOf(row, String(secret ?? ""));
  return auth ? { url, auth } : null;
}
