import { claimFacebookLeadIntake } from "../../_shared/facebook-lead-dedup.ts";
import type { WebhookContext } from "../context.ts";
import { fetchFacebookLead } from "../leadgen/lead-fields.ts";
import { type LeadgenIntegration, settingsOf } from "../leadgen/integration.ts";
import { findDuplicateLead } from "./find-duplicate.ts";
import { insertNewLead } from "./insert-new.ts";
import { buildMappedLead } from "./mapped-lead.ts";
import { notifyWithoutLead } from "./notify-only.ts";
import { updateExistingLead } from "./update-existing.ts";

/**
 * A lead on a form the integration maps: a notification-only run, an
 * update of the same person's lead (by phone, then email), or a new lead.
 */
export async function processMappedLeadgen(
  ctx: WebhookContext,
  integration: LeadgenIntegration,
  leadgenId: string,
  formId: string,
): Promise<void> {
  const mappedIntake = await claimFacebookLeadIntake(ctx.supabase, {
    tenantId: integration.tenant_id,
    leadgenId,
    formId,
  });
  if (mappedIntake.duplicate) {
    return;
  }

  const accessToken = await integrationToken(ctx, integration);
  if (!accessToken) {
    console.error("No access token for integration");
    return;
  }

  const leadData = await fetchFacebookLead(
    leadgenId,
    accessToken,
    "Failed to fetch lead from Facebook:",
  );
  if (!leadData) {
    return;
  }

  const formMapping = settingsOf(integration).form_mappings?.[formId] || {};
  const lead = await buildMappedLead(ctx.supabase, {
    leadData,
    leadgenId,
    formId,
    tenantId: integration.tenant_id,
    formMapping,
  });

  if (formMapping.create_crm_lead === false) {
    await notifyWithoutLead(ctx, integration, lead, { leadgenId, formId });
    return;
  }

  const existingLead = await findDuplicateLead(
    ctx.supabase,
    integration.tenant_id,
    lead.record,
  );
  if (existingLead) {
    await updateExistingLead(ctx, integration, existingLead, lead, {
      leadgenId,
      formId,
      tagId: formMapping.tag_id,
    });
    return;
  }
  await insertNewLead(ctx, integration, lead, {
    leadgenId,
    formId,
    tagId: formMapping.tag_id,
  });
}

/** The integration's page token, or its source's when it is shared. */
async function integrationToken(
  ctx: WebhookContext,
  integration: LeadgenIntegration,
): Promise<string | null | undefined> {
  let accessToken = integration.api_key;
  if (integration.shared_from_integration_id && !accessToken) {
    const { data: sourceIntegration } = await ctx.supabase
      .from("tenant_integrations")
      .select("api_key")
      .eq("id", integration.shared_from_integration_id)
      .eq("is_active", true)
      .maybeSingle();
    if (sourceIntegration?.api_key) {
      accessToken = sourceIntegration.api_key;
    }
  }
  return accessToken;
}

/** Stamps the integration's last_sync_at. */
export async function markIntegrationSynced(
  ctx: WebhookContext,
  integration: LeadgenIntegration,
): Promise<void> {
  await ctx.supabase
    .from("tenant_integrations")
    .update({ last_sync_at: new Date().toISOString() })
    .eq("id", integration.id);
}
