import { DEFAULT_GROK_HMAC_HEADER } from "../_shared/agent-channel/grok-webhook.ts";
import type { serviceClient } from "../_shared/supabase-clients.ts";
import {
  type GrokPatch,
  validateGrokPatch,
} from "../carmen-project-grok-settings/grok-patch.ts";
import { HttpError } from "../carmen-project-grok-settings/auth.ts";

/** Saves tenant meeting-summary Grok settings and Vault secret. */
export async function saveTenantMeetingGrok(
  sb: ReturnType<typeof serviceClient>,
  tenantId: string,
  patch: GrokPatch,
  enabled: boolean,
  fallbackMinutes: number | null,
): Promise<void> {
  validateGrokPatch(patch);
  if (
    fallbackMinutes !== null &&
    (fallbackMinutes < 5 || fallbackMinutes > 120)
  ) {
    throw new HttpError(400, "fallback_minutes must be between 5 and 120");
  }

  const header =
    patch.auth === "hmac"
      ? patch.signatureHeader || DEFAULT_GROK_HMAC_HEADER
      : null;

  await sb.from("tenant_meeting_summary_grok").upsert(
    {
      tenant_id: tenantId,
      enabled,
      fallback_minutes: fallbackMinutes ?? 15,
      grok_webhook_url: patch.url,
      grok_webhook_auth: patch.auth,
      grok_webhook_signature_header: header,
    },
    { onConflict: "tenant_id" },
  );

  if (!patch.url) {
    await sb.rpc("tenant_meeting_summary_grok_secret_delete", {
      p_tenant_id: tenantId,
    });
    return;
  }

  if (patch.clearSecret) {
    await sb.rpc("tenant_meeting_summary_grok_secret_delete", {
      p_tenant_id: tenantId,
    });
    return;
  }
  if (patch.secret) {
    const { error } = await sb.rpc("tenant_meeting_summary_grok_secret_set", {
      p_tenant_id: tenantId,
      p_secret: patch.secret,
    });
    if (error) {
      throw new HttpError(500, error.message);
    }
    return;
  }
  const { data: row } = await sb
    .from("tenant_meeting_summary_grok")
    .select("grok_webhook_secret_last4")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (enabled && patch.url && !row?.grok_webhook_secret_last4) {
    throw new HttpError(400, "Paste the webhook secret to save");
  }
}
