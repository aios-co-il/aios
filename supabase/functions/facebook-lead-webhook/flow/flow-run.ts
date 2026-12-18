import { facebookTriggerAutomationSucceeded } from "../../_shared/facebook-lead-dedup.ts";
import {
  postTrigger,
  type WebhookContext,
  type WebhookDb,
} from "../context.ts";
import type { FlowLead } from "./flow-lead.ts";
import type { FlowStep } from "./flow-step.ts";

/** What saving a flow lead decided. */
export type SavedFlowLead =
  | { stop: false; leadId: string | null }
  | { stop: true; markProcessed: boolean };

/**
 * Creates the CRM lead (unless one exists), or for a flow that creates none
 * records a notification receipt. A failed insert stops this flow; a
 * duplicate receipt stops it and marks the tenant done.
 */
export async function saveFlowLead(
  supabase: WebhookDb,
  lead: FlowLead,
  input: {
    skipCrmLead: boolean;
    existingLeadId: string | null;
    tenantId: string;
    leadgenId: string;
    formId: string;
  },
): Promise<SavedFlowLead> {
  const leadId = input.skipCrmLead ? null : input.existingLeadId;
  if (!input.skipCrmLead && !leadId) {
    const { data: newFlowLead, error: flowInsertErr } = await supabase
      .from("leads")
      .insert(lead.record)
      .select("id")
      .single();

    if (flowInsertErr) {
      console.error("Error inserting flow-based lead:", flowInsertErr);
      return { stop: true, markProcessed: false };
    }
    return { stop: false, leadId: newFlowLead.id };
  }
  if (input.skipCrmLead) {
    const { error: receiptError } = await supabase
      .from("lead_notification_events")
      .insert({
        tenant_id: input.tenantId,
        source: "facebook",
        external_id: input.leadgenId,
        client_id: lead.record.client_id ?? null,
        form_id: input.formId,
      });
    if (receiptError?.code === "23505") {
      return { stop: true, markProcessed: true };
    }
    if (receiptError) {
      throw receiptError;
    }
  }
  return { stop: false, leadId };
}

/**
 * Runs the flow by its id (source: flow) and, when it reports a success,
 * records the lead in flow_processed_leads so a retry skips it.
 */
export async function triggerFlow(
  ctx: WebhookContext,
  flowStep: FlowStep,
  lead: FlowLead,
  input: {
    flowLeadId: string | null;
    skipCrmLead: boolean;
    tenantId: string;
    leadgenId: string;
    formId: string;
  },
): Promise<void> {
  const { record } = lead;
  let triggerSucceeded = false;
  try {
    const triggerResponse = await postTrigger(ctx, {
      automationId: flowStep.automation_id,
      source: "flow",
      data: {
        ...(input.flowLeadId ? { lead_id: input.flowLeadId } : {}),
        contact_name: record.contact_name || "",
        company_name: record.company_name || "",
        phone: record.phone || "",
        email: record.email || "",
        source: "paid_ads",
        status: record.status || "",
        agency_id: record.agency_id || "",
        notes: record.notes || "",
        facebook_form_id: input.formId,
        facebook_leadgen_id: input.leadgenId,
        crm_lead_created: !input.skipCrmLead && Boolean(input.flowLeadId),
        ...lead.routingPayload,
        ...lead.fbFields,
      },
    });
    if (triggerResponse.ok) {
      triggerSucceeded = facebookTriggerAutomationSucceeded(
        await triggerResponse.json(),
      );
    } else {
      console.error(
        "Error triggering flow automation:",
        await triggerResponse.text(),
      );
    }
  } catch (e) {
    console.error("Error triggering flow automation:", e);
  }

  if (triggerSucceeded) {
    const { error: processedErr } = await ctx.supabase
      .from("flow_processed_leads")
      .insert({
        automation_id: flowStep.automation_id,
        tenant_id: input.tenantId,
        leadgen_id: input.leadgenId,
        facebook_form_id: input.formId,
      });
    if (processedErr && processedErr.code !== "23505") {
      console.error("Error recording flow_processed_leads:", processedErr);
    }
  }
}
