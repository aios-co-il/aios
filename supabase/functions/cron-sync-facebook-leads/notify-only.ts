// A form set to notify only: record the receipt (once per lead) and trigger
// lead_created automations without creating a CRM lead.
import { postTrigger, type SyncContext } from "./sync-context.ts";

export async function notifyWithoutLead(
  ctx: SyncContext,
  lead: {
    tenantId: string;
    formId: string;
    leadgenId: string;
    clientId: string | null;
    leadRecord: Record<string, any>;
    routingPayload: Record<string, unknown>;
  },
): Promise<void> {
  const { leadRecord } = lead;
  const { error: receiptError } = await ctx.supabase
    .from("lead_notification_events")
    .insert({
      tenant_id: lead.tenantId,
      source: "facebook",
      external_id: lead.leadgenId,
      client_id: lead.clientId,
      form_id: lead.formId,
    });
  if (receiptError?.code === "23505") {
    ctx.totals.skipped++;
    return;
  }
  if (receiptError) {
    throw receiptError;
  }

  const automationResponse = await postTrigger(ctx, {
    trigger_type: "lead_created",
    source: "facebook_poll",
    tenant_id: lead.tenantId,
    data: {
      contact_name: leadRecord.contact_name || "",
      company_name: leadRecord.company_name || "",
      phone: leadRecord.phone || "",
      email: leadRecord.email || "",
      source: leadRecord.source || "paid_ads",
      status: leadRecord.status || "",
      agency_id: leadRecord.agency_id || "",
      facebook_form_id: lead.formId,
      facebook_leadgen_id: lead.leadgenId,
      crm_lead_created: false,
      ...lead.routingPayload,
    },
  });
  if (!automationResponse.ok) {
    throw new Error(
      `Notification-only automation failed: ${await automationResponse.text()}`,
    );
  }
  ctx.totals.synced++;
}
