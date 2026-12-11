import { postTrigger, type WebhookContext } from "../context.ts";
import type { LeadgenIntegration } from "../leadgen/integration.ts";
import { fbPrefixedFields } from "../leadgen/lead-fields.ts";
import type { MappedLead, MappedLeadRecord } from "./mapped-lead.ts";
import { markIntegrationSynced } from "./process-mapped.ts";

const CONTACT_FIELDS = [
  "full_name",
  "first_name",
  "last_name",
  "email",
  "phone_number",
  "phone",
];

/**
 * A new lead: the row (custom answers appended to its notes), its sales
 * people and tag, then the lead_created and inbound_webhook_lead triggers.
 * A failed insert is logged and stops there.
 */
export async function insertNewLead(
  ctx: WebhookContext,
  integration: LeadgenIntegration,
  lead: MappedLead,
  ids: { leadgenId: string; formId: string; tagId?: string | null },
): Promise<void> {
  const { record, fieldData } = lead;
  const fbFields = fbPrefixedFields(fieldData);
  appendCustomFields(record, fieldData);

  const { data: newLead, error: insertError } = await ctx.supabase
    .from("leads")
    .insert(record)
    .select("id")
    .single();
  if (insertError) {
    console.error("Error inserting lead:", insertError);
    return;
  }
  const leadId = (newLead as { id: string }).id;
  await linkSalesPeople(ctx, integration, leadId, lead.salesPersonIds);
  if (ids.tagId) {
    const { error: tagError } = await ctx.supabase
      .from("chat_contact_tags")
      .insert({
        tag_id: ids.tagId,
        lead_id: leadId,
        tenant_id: integration.tenant_id,
        user_id: "00000000-0000-0000-0000-000000000000",
      });
    if (tagError) {
      console.error("Error applying tag to lead:", tagError);
    }
  }

  const data = {
    lead_id: leadId,
    contact_name: record.contact_name || "",
    company_name: record.company_name || "",
    phone: record.phone || "",
    email: record.email || "",
    source: record.source || "paid_ads",
    status: record.status || "new",
    agency_id: record.agency_id || "",
    notes: record.notes || "",
    facebook_form_id: ids.formId,
  };
  // Legacy lead_created automations and Flow Builder: the flow trigger checks
  // the form id, so one flow can serve all mapped client forms.
  try {
    const res = await postTrigger(ctx, {
      trigger_type: "lead_created",
      source: "facebook_webhook",
      tenant_id: integration.tenant_id,
      data: {
        ...data,
        facebook_leadgen_id: ids.leadgenId,
        ...lead.routingPayload,
        ...fbFields,
      },
    });
    await res.json();
  } catch (triggerError) {
    console.error("Error triggering CRM automations:", triggerError);
  }
  try {
    const res = await postTrigger(ctx, {
      trigger_type: "inbound_webhook_lead",
      source: "crm",
      tenant_id: integration.tenant_id,
      data: { ...data, ...fbFields },
    });
    await res.json();
  } catch (inboundError) {
    console.error("Error triggering inbound_webhook_lead:", inboundError);
  }
  await markIntegrationSynced(ctx, integration);
}

/** Appends every non-contact answer to the lead's notes. */
function appendCustomFields(
  record: MappedLeadRecord,
  fieldData: Record<string, string>,
): void {
  const customFieldLines = Object.entries(fieldData)
    .filter(([name, value]) => value && !CONTACT_FIELDS.includes(name))
    .map(([name, value]) => `${name}: ${value}`);
  if (customFieldLines.length > 0) {
    record.notes =
      (record.notes || "") +
      "\n\n--- שדות טופס פייסבוק ---\n" +
      customFieldLines.join("\n");
  }
}

/** One lead_sales_people row per sales person on the form mapping. */
async function linkSalesPeople(
  ctx: WebhookContext,
  integration: LeadgenIntegration,
  leadId: string,
  salesPersonIds: Array<string>,
): Promise<void> {
  if (salesPersonIds.length === 0) {
    return;
  }
  const { error: junctionError } = await ctx.supabase
    .from("lead_sales_people")
    .insert(
      salesPersonIds.map((spId) => ({
        lead_id: leadId,
        sales_person_id: spId,
        tenant_id: integration.tenant_id,
      })),
    );
  if (junctionError) {
    console.error("Error inserting lead_sales_people:", junctionError);
  }
}
