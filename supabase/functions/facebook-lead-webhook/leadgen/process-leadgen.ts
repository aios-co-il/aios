import type { WebhookContext } from "../context.ts";
import { processFlowLeadgen } from "../flow/process-flow-leadgen.ts";
import { processMappedLeadgen } from "../mapped/process-mapped.ts";
import { type LeadgenIntegration, settingsOf } from "./integration.ts";
import { recordUnmappedLeadgen } from "./unmapped.ts";

/** One leadgen change from Meta. */
export type LeadgenChange = {
  leadgen_id: string;
  form_id: string;
  page_id: string;
};

/**
 * Routes one new lead: to the integration whose form mappings name its
 * form, else to the active flows whose trigger names it, else records it
 * as unmapped.
 */
export async function processLeadgen(
  ctx: WebhookContext,
  change: LeadgenChange,
): Promise<void> {
  const leadgenId = change.leadgen_id;
  const formId = change.form_id;

  await stampLastWebhook(ctx, change.page_id);

  // Find the integration for this page/form
  const { data: integrations, error: intError } = await ctx.supabase
    .from("tenant_integrations")
    .select("*")
    .eq("integration_type", "facebook_lead_ads")
    .eq("is_active", true);

  if (intError) {
    console.error("Error finding integrations:", intError);
    return;
  }

  // Find matching integration by form_id in form_mappings
  const integration = (integrations as Array<LeadgenIntegration> | null)?.find(
    (i) => Boolean(settingsOf(i).form_mappings?.[formId]),
  );

  if (!integration) {
    const flowTook = await processFlowLeadgen(ctx, leadgenId, formId);
    if (!flowTook) {
      await recordUnmappedLeadgen(
        ctx,
        (integrations as Array<LeadgenIntegration> | null) ?? [],
        change,
      );
    }
    return;
  }
  await processMappedLeadgen(ctx, integration, leadgenId, formId);
}

/**
 * Stamps last_webhook_at on the integrations subscribed to the page
 * (best-effort), so the polling sync knows webhooks arrive.
 */
async function stampLastWebhook(
  ctx: WebhookContext,
  pageId: string,
): Promise<void> {
  try {
    const { data: pageInts } = await ctx.supabase
      .from("tenant_integrations")
      .select("id, settings")
      .eq("integration_type", "facebook_lead_ads")
      .eq("is_active", true);
    for (const pi of (pageInts as Array<LeadgenIntegration> | null) ?? []) {
      const s = settingsOf(pi);
      if (s?.page_subscriptions?.[pageId]) {
        await ctx.supabase
          .from("tenant_integrations")
          .update({
            settings: { ...s, last_webhook_at: new Date().toISOString() },
          })
          .eq("id", pi.id);
      }
    }
  } catch (e) {
    console.warn("last_webhook_at stamp failed", e);
  }
}
