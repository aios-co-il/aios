import {
  applyRepeatInboundReopen,
  reopenRepeatLead,
} from "../../_shared/lead-repeat-reopen.ts";
import { unarchiveExistingLead } from "../../_shared/unarchive-lead.ts";
import type { WebhookContext } from "../context.ts";
import type { LeadgenIntegration } from "../leadgen/integration.ts";
import type { ExistingLead } from "./find-duplicate.ts";
import type { MappedLead } from "./mapped-lead.ts";
import { markIntegrationSynced } from "./process-mapped.ts";

const FIELDS_FILLED_WHEN_EMPTY = [
  "contact_name",
  "email",
  "phone",
  "sales_person_id",
  "client_id",
] as const;

/**
 * The same person sent the form again: fill the lead's empty fields, store
 * the new answers, note the duplicate, reopen the lead and tag it.
 */
export async function updateExistingLead(
  ctx: WebhookContext,
  integration: LeadgenIntegration,
  existingLead: ExistingLead,
  lead: MappedLead,
  ids: { leadgenId: string; formId: string; tagId?: string | null },
): Promise<void> {
  const { record } = lead;
  const updates: Record<string, unknown> = {};
  for (const field of FIELDS_FILLED_WHEN_EMPTY) {
    if (!existingLead[field] && record[field]) {
      updates[field] = record[field];
    }
  }
  updates.facebook_form_id = ids.formId;
  updates.facebook_leadgen_id = ids.leadgenId;
  updates.form_data = lead.fieldData;
  updates.form_qa_summary = lead.routingPayload.form_qa_summary;

  const newNote = `\n\n[${new Date().toISOString()}] Facebook Lead Ads duplicate: leadgen_id=${ids.leadgenId}`;
  const existingNotes = existingLead.notes || "";
  if (!existingNotes.includes(ids.leadgenId)) {
    updates.notes = existingNotes + newNote;
  }
  await unarchiveExistingLead(
    ctx.supabase,
    integration.tenant_id,
    existingLead,
    updates,
  );
  Object.assign(
    updates,
    applyRepeatInboundReopen(existingLead, {
      source: record.source || "paid_ads",
    }),
  );
  updates.updated_at = new Date().toISOString();

  const { error: updateError } = await reopenRepeatLead(
    ctx.supabase,
    existingLead,
    updates,
    { source: record.source || "paid_ads", campaignName: record.campaign_name },
  );
  if (updateError) {
    console.error("❌ Error updating existing lead:", updateError);
  }

  if (ids.tagId) {
    await tagExistingLead(ctx, integration, existingLead.id, ids.tagId);
  }
  await markIntegrationSynced(ctx, integration);
}

/** Adds the form's tag to the lead unless it already has it. */
async function tagExistingLead(
  ctx: WebhookContext,
  integration: LeadgenIntegration,
  leadId: string,
  tagId: string,
): Promise<void> {
  const { data: existingTagLink } = await ctx.supabase
    .from("chat_contact_tags")
    .select("id")
    .eq("lead_id", leadId)
    .eq("tag_id", tagId)
    .maybeSingle();
  if (existingTagLink) {
    return;
  }
  const { error: tagError } = await ctx.supabase
    .from("chat_contact_tags")
    .insert({
      tag_id: tagId,
      lead_id: leadId,
      tenant_id: integration.tenant_id,
      user_id: "00000000-0000-0000-0000-000000000000",
    });
  if (tagError) {
    console.error("Error applying tag to existing lead:", tagError);
  }
}
