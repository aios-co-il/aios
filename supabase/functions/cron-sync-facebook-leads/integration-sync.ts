// Pass 1: each active facebook_lead_ads integration polls its mapped forms,
// unless it receives leads by a webhook that fired in the last 15 minutes.
import { syncMappedForm } from "./form-sync.ts";
import type { IntegrationSettings, SyncContext } from "./sync-context.ts";

const WEBHOOK_FRESH_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The integration's token, or its shared source's. */
async function accessTokenOf(supabase: any, integration: any) {
  let accessToken = integration.api_key;
  if (!accessToken && integration.shared_from_integration_id) {
    const { data: sourceInt } = await supabase
      .from("tenant_integrations")
      .select("api_key")
      .eq("id", integration.shared_from_integration_id)
      .single();
    accessToken = sourceInt?.api_key;
  }
  return accessToken;
}

export async function syncIntegration(
  ctx: SyncContext,
  integration: any,
): Promise<void> {
  const accessToken = await accessTokenOf(ctx.supabase, integration);
  if (!accessToken) {
    ctx.totals.errors.push(`Integration ${integration.id}: No access token`);
    return;
  }

  const settings = integration.settings as IntegrationSettings | null;
  const formEntries = Object.entries(settings?.form_mappings || {});

  // Skip integrations that opted into webhook delivery (with stale fallback: 15 min)
  const deliveryMode = (settings as any)?.delivery_mode as string | undefined;
  if (deliveryMode === "webhook") {
    const lastWebhookAt = (settings as any)?.last_webhook_at as
      string | undefined;
    const ageMs = lastWebhookAt
      ? Date.now() - new Date(lastWebhookAt).getTime()
      : Infinity;
    if (lastWebhookAt && ageMs < WEBHOOK_FRESH_MS) {
      ctx.totals.skipped += formEntries.length;
      return;
    }
    // else: webhook is stale or never fired — fall through to polling this round
  }

  if (formEntries.length === 0) {
    return;
  }

  // Determine since timestamp: use last_sync_at if available, otherwise 24 hours ago
  const lastSyncAt = integration.last_sync_at
    ? new Date(integration.last_sync_at as string)
    : null;
  const sinceDate = lastSyncAt || new Date(Date.now() - DAY_MS);
  const sinceTimestamp = Math.floor(sinceDate.getTime() / 1000);

  for (const [formId, mapping] of formEntries) {
    await syncMappedForm(
      ctx,
      integration,
      accessToken,
      formId,
      mapping,
      sinceTimestamp,
    );
  }

  // Update last_sync_at for the integration
  await ctx.supabase
    .from("tenant_integrations")
    .update({ last_sync_at: new Date().toISOString() })
    .eq("id", integration.id);
}
