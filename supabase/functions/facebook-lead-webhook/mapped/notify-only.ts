import { postTrigger, type WebhookContext } from "../context.ts";
import type { LeadgenIntegration } from "../leadgen/integration.ts";
import type { MappedLead } from "./mapped-lead.ts";
import { markIntegrationSynced } from "./process-mapped.ts";

/**
 * A notification-only form mapping: forwards the whole Facebook payload to
 * Flow Builder without creating a CRM lead. One generic lead_created flow
 * can serve every mapped client through {{client_phone}} and
 * {{form_qa_summary}}. A receipt row stops a second delivery.
 */
export async function notifyWithoutLead(
  ctx: WebhookContext,
  integration: LeadgenIntegration,
  lead: MappedLead,
  ids: { leadgenId: string; formId: string },
): Promise<void> {
  const { record, routingPayload } = lead;
  const { error: receiptError } = await ctx.supabase
    .from("lead_notification_events")
    .insert({
      tenant_id: integration.tenant_id,
      source: "facebook",
      external_id: ids.leadgenId,
      client_id: record.client_id || null,
      form_id: ids.formId,
    });
  if (receiptError?.code === "23505") {
    return;
  }
  if (receiptError) {
    throw receiptError;
  }

  const triggerResponse = await postTrigger(ctx, {
    trigger_type: "lead_created",
    source: "facebook_webhook",
    tenant_id: integration.tenant_id,
    data: {
      contact_name: record.contact_name || "",
      company_name: record.company_name || "",
      phone: record.phone || "",
      email: record.email || "",
      source: record.source || "paid_ads",
      status: record.status || "",
      agency_id: record.agency_id || "",
      facebook_form_id: ids.formId,
      facebook_leadgen_id: ids.leadgenId,
      crm_lead_created: false,
      ...routingPayload,
    },
  });
  if (!triggerResponse.ok) {
    console.error(
      "Notification-only lead automation failed:",
      await triggerResponse.text(),
    );
  }
  await markIntegrationSynced(ctx, integration);
}
