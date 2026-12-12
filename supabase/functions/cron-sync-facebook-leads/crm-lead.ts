// Imports a Facebook lead into the CRM: insert it, apply the form's tag and
// trigger lead_created automations.
import {
  fbFieldsOf,
  type FormMapping,
  postTrigger,
  type SyncContext,
} from "./sync-context.ts";

const SYSTEM_USER = "00000000-0000-0000-0000-000000000000";

export async function importCrmLead(
  ctx: SyncContext,
  lead: {
    tenantId: string;
    formId: string;
    leadgenId: string;
    mapping: FormMapping;
    leadRecord: Record<string, any>;
    routingPayload: Record<string, unknown>;
    fieldData: Record<string, string>;
    firstPage: boolean;
  },
): Promise<void> {
  const { supabase, totals } = ctx;
  const { leadgenId } = lead;
  const { data: newLead, error: insertError } = await supabase
    .from("leads")
    .insert(lead.leadRecord)
    .select()
    .single();

  if (insertError) {
    if (lead.firstPage) {
      console.error(`Error inserting lead ${leadgenId}:`, insertError);
    }
    totals.errors.push(
      `Lead ${leadgenId}: Insert error - ${insertError.message}`,
    );
    return;
  }

  totals.synced++;

  // Apply tag if configured
  if (lead.mapping.tag_id) {
    const { error: tagError } = await supabase
      .from("chat_contact_tags")
      .insert({
        tag_id: lead.mapping.tag_id,
        lead_id: newLead.id,
        tenant_id: lead.tenantId,
        user_id: SYSTEM_USER,
      });

    if (tagError) {
      console.error(`⚠️ Error applying tag to lead ${newLead.id}:`, tagError);
    }
  }

  const payload = {
    trigger_type: "lead_created",
    data: {
      id: newLead.id,
      lead_id: newLead.id,
      company_name: newLead.company_name,
      contact_name: newLead.contact_name,
      phone: newLead.phone,
      email: newLead.email,
      status: newLead.status,
      source: newLead.source,
      agency_id: newLead.agency_id,
      facebook_form_id: lead.formId,
      facebook_leadgen_id: leadgenId,
      ...lead.routingPayload,
      // Later pages (pagination) never sent the fb_ fields.
      ...(lead.firstPage ? fbFieldsOf(lead.fieldData) : {}),
    },
    tenant_id: lead.tenantId,
  };
  if (!lead.firstPage) {
    try {
      await postTrigger(ctx, payload);
    } catch (e) {
      console.error("Automation error:", e);
    }
    return;
  }

  // Trigger lead_created automation
  try {
    const automationResponse = await postTrigger(ctx, payload);
    if (!automationResponse.ok) {
      console.error(
        `⚠️ Failed to trigger automation:`,
        await automationResponse.text(),
      );
    }
  } catch (automationError) {
    console.error(`⚠️ Error triggering automation:`, automationError);
  }
}
