import type { DbClient } from "../supabase-clients.ts";
import {
  grokAuthOf,
  isAllowedGrokWebhookUrl,
  type GrokDestinationRow,
} from "../project-routes/grok-destination.ts";

export type TenantMeetingGrokSettings = {
  enabled: boolean;
  fallbackMinutes: number;
  url: string;
  auth: import("../agent-channel/grok-webhook.ts").GrokWebhookAuth;
};

/** Loads the tenant's meeting-summary Grok destination when enabled and complete. */
export async function loadTenantMeetingGrokSettings(
  sb: DbClient,
  tenantId: string,
): Promise<TenantMeetingGrokSettings | null> {
  const { data: row, error } = await sb
    .from("tenant_meeting_summary_grok")
    .select(
      "enabled, fallback_minutes, grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header",
    )
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error || !row?.enabled) {
    return null;
  }
  const url = row.grok_webhook_url?.trim();
  if (!url || !isAllowedGrokWebhookUrl(url)) {
    return null;
  }
  const { data: secret, error: secretErr } = await sb.rpc(
    "tenant_meeting_summary_grok_secret_get",
    { p_tenant_id: tenantId },
  );
  if (secretErr) {
    console.error(
      "[meeting-summary-grok] secret read failed",
      tenantId,
      secretErr.message,
    );
    return null;
  }
  const auth = grokAuthOf(row as GrokDestinationRow, String(secret ?? ""));
  if (!auth) {
    return null;
  }
  return {
    enabled: true,
    fallbackMinutes: Number(row.fallback_minutes) || 15,
    url,
    auth,
  };
}
