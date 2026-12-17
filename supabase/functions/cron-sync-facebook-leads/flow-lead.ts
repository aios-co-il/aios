// Pass 2, one lead: skip it when claimed, processed or deleted, else trigger
// the flow's automation with the lead's data. FLOW-ONLY MODE: the lead is not
// created in this tenant's CRM; it stays in the tenant that owns the page.
import { facebookTriggerAutomationSucceeded } from "../_shared/facebook-lead-dedup.ts";
import { firstActiveLeadStageKeyOrNull } from "../_shared/lead-pipeline-stage.ts";
import {
  buildLeadRoutingPayload,
  resolveLeadClient,
} from "../_shared/lead-routing.ts";
import { flowContact } from "./flow-contact.ts";
import type { FlowForm } from "./flow-forms.ts";
import { isSkippedFlowLead } from "./flow-lead-skip.ts";
import {
  fbFieldsOf,
  parseFieldData,
  postTrigger,
  type SyncContext,
} from "./sync-context.ts";

export async function processFlowLead(
  ctx: SyncContext,
  info: FlowForm,
  triggerConfig: any,
  fbLead: any,
): Promise<void> {
  const { supabase, totals } = ctx;
  const leadgenId = fbLead.id;
  if (await isSkippedFlowLead(supabase, info, leadgenId)) {
    totals.skipped++;
    return;
  }

  const fieldData = parseFieldData(fbLead);
  const flowClient = await resolveLeadClient(
    supabase,
    info.tenantId,
    triggerConfig?.client_id,
  );
  const flowRoutingPayload = buildLeadRoutingPayload(flowClient, fieldData);
  const contact = flowContact(
    triggerConfig?.facebook_form_fields || [],
    fieldData,
  );
  totals.synced++;

  const initialStageKey = await firstActiveLeadStageKeyOrNull(
    supabase,
    info.tenantId,
  );

  // Trigger automation — directly target the specific flow automation
  // (no lead_id because we did NOT create a CRM lead in this tenant)
  let triggerSucceeded = false;
  try {
    const triggerResponse = await postTrigger(ctx, {
      automationId: info.automationId,
      source: "flow",
      data: {
        company_name: contact.company,
        contact_name: contact.contact,
        phone: contact.phone,
        email: contact.email,
        status: initialStageKey || "",
        source: "paid_ads",
        facebook_form_id: info.formId,
        facebook_leadgen_id: leadgenId,
        ...flowRoutingPayload,
        ...fbFieldsOf(fieldData),
      },
      tenant_id: info.tenantId,
    });
    if (triggerResponse.ok) {
      triggerSucceeded = facebookTriggerAutomationSucceeded(
        await triggerResponse.json(),
      );
    } else {
      console.error(
        "Flow automation trigger error:",
        await triggerResponse.text(),
      );
    }
  } catch (e) {
    console.error("Flow automation trigger error:", e);
  }

  if (triggerSucceeded) {
    await supabase.from("flow_processed_leads").insert({
      automation_id: info.automationId,
      tenant_id: info.tenantId,
      leadgen_id: leadgenId,
      facebook_form_id: info.formId,
    });
  }
}
