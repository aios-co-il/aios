import { fetchFirstActiveLeadStageKey } from "../../_shared/lead-pipeline-stage.ts";
import {
  buildLeadRoutingPayload,
  resolveLeadClient,
} from "../../_shared/lead-routing.ts";
import { resolveTenantHomeAgencyId } from "../../_shared/resolve-tenant-agency.ts";
import type { WebhookDb } from "../context.ts";
import {
  detectContactFields,
  type FacebookLead,
  fbPrefixedFields,
  fieldDataOf,
  leadNotes,
} from "../leadgen/lead-fields.ts";
import type { FlowTriggerConfig } from "./flow-step.ts";

/** A flow lead: the CRM row it would create and what the trigger sends. */
export type FlowLead = {
  record: FlowLeadRecord;
  routingPayload: ReturnType<typeof buildLeadRoutingPayload>;
  fbFields: Record<string, string>;
};

/** The leads row a flow creates. */
export type FlowLeadRecord = {
  company_name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  source: string;
  status: string;
  tenant_id: string;
  agency_id: string | null;
  client_id: string | null;
  facebook_form_id: string;
  facebook_leadgen_id: string;
  form_data: Record<string, string>;
  form_qa_summary: unknown;
  notes: string;
};

/** The lead row and trigger fields for a flow, the client routed as the step says. */
export async function buildFlowLead(
  supabase: WebhookDb,
  input: {
    leadData: FacebookLead;
    leadgenId: string;
    formId: string;
    tenantId: string;
    stepConfig: FlowTriggerConfig;
  },
): Promise<FlowLead> {
  const { leadData, leadgenId, formId, tenantId, stepConfig } = input;
  const fieldData = fieldDataOf(leadData);
  const flowClient = await resolveLeadClient(
    supabase,
    tenantId,
    stepConfig.client_id,
  );
  const routingPayload = buildLeadRoutingPayload(flowClient, fieldData);

  const initialStage = await fetchFirstActiveLeadStageKey(supabase, tenantId);
  if (!initialStage.ok) {
    throw new Error(
      initialStage.reason === "query_failed"
        ? "Failed to load lead pipeline stages"
        : "No active lead pipeline stage configured for tenant",
    );
  }

  const contact = detectContactFields(leadData, {
    name:
      fieldData.full_name ||
      `${fieldData.first_name || ""} ${fieldData.last_name || ""}`.trim() ||
      null,
    phone: fieldData.phone_number || fieldData.phone || null,
    email: fieldData.email || null,
  });

  const record: FlowLeadRecord = {
    company_name: contact.name || fieldData.company || "Facebook Lead",
    contact_name: contact.name || null,
    email: contact.email || null,
    phone: contact.phone || null,
    source: "paid_ads",
    status: initialStage.stageKey,
    tenant_id: tenantId,
    agency_id: stepConfig.agency_id || null,
    client_id: flowClient?.client_id || null,
    facebook_form_id: formId,
    facebook_leadgen_id: leadgenId,
    form_data: fieldData,
    form_qa_summary: routingPayload.form_qa_summary,
    notes: leadNotes(
      leadgenId,
      formId,
      "Facebook Lead Ads (via Flow)",
      fieldData,
    ),
  };

  if (!record.agency_id && tenantId) {
    record.agency_id = await resolveTenantHomeAgencyId(supabase, tenantId);
  }

  return { record, routingPayload, fbFields: fbPrefixedFields(fieldData) };
}
