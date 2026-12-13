import type { WebhookContext } from "../context.ts";
import type { LeadgenChange } from "./process-leadgen.ts";
import {
  type LeadAdsSettings,
  type LeadgenIntegration,
  settingsOf,
} from "./integration.ts";

/** The lead_notification_events source of a lead no form mapping took. */
export const UNMAPPED_SOURCE = "fb-unmapped";

/**
 * Leaves a trace of a lead whose form no integration maps and no flow
 * names (AIO-754): one warning naming the page and form, without lead
 * data, and one lead_notification_events row for each tenant that owns
 * the page. Meta still gets its 200.
 */
export async function recordUnmappedLeadgen(
  ctx: WebhookContext,
  integrations: Array<LeadgenIntegration>,
  change: LeadgenChange,
): Promise<void> {
  console.warn(
    `facebook-lead-webhook: unmapped form ${change.form_id} on page ${change.page_id}; lead not stored`,
  );
  const tenants = await pageTenants(ctx, integrations, change.page_id);
  if (tenants.length === 0) {
    return;
  }
  const { error } = await ctx.supabase.from("lead_notification_events").upsert(
    tenants.map((tenantId) => ({
      tenant_id: tenantId,
      source: UNMAPPED_SOURCE,
      external_id: change.leadgen_id,
      form_id: change.form_id,
    })),
    { onConflict: "tenant_id,source,external_id", ignoreDuplicates: true },
  );
  if (error) {
    console.error("Unmapped lead record failed:", error);
  }
}

/**
 * The tenants that own a page: their lead ads integration subscribes to
 * it or maps a form of it, or one of their flow triggers names it.
 */
async function pageTenants(
  ctx: WebhookContext,
  integrations: Array<LeadgenIntegration>,
  pageId: string,
): Promise<Array<string>> {
  const tenants = new Set<string>();
  for (const integration of integrations) {
    const settings = settingsOf(integration);
    const mapsPage = Object.values(settings.form_mappings ?? {}).some(
      (mapping) => mapping.page_id === pageId,
    );
    if (subscribesPage(settings, pageId) || mapsPage) {
      tenants.add(integration.tenant_id);
    }
  }
  const { data: steps, error } = await ctx.supabase
    .from("automation_flow_steps")
    .select("tenant_id")
    .eq("step_type", "trigger")
    .filter("configuration->>facebook_page_id", "eq", pageId);
  if (error) {
    console.error("Unmapped lead page lookup failed:", error);
  }
  for (const step of (steps as Array<{ tenant_id: string }> | null) ?? []) {
    tenants.add(step.tenant_id);
  }
  return [...tenants];
}

/**
 * Whether the integration subscribes to the page: a page_subscriptions
 * entry that is not unsubscribed, or, with no entry for the page, the page
 * chosen through facebook-auth's subscribe_page (settings.page_id).
 */
function subscribesPage(settings: LeadAdsSettings, pageId: string): boolean {
  const entry = settings.page_subscriptions?.[pageId];
  if (entry === undefined) {
    return settings.page_id === pageId;
  }
  if (entry && typeof entry === "object") {
    return (entry as { status?: unknown }).status !== "unsubscribed";
  }
  return Boolean(entry);
}
