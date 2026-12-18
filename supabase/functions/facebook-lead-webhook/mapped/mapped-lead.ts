import { fetchFirstActiveLeadStageKey } from "../../_shared/lead-pipeline-stage.ts";
import {
  buildLeadRoutingPayload,
  resolveLeadClient,
} from "../../_shared/lead-routing.ts";
import { resolveTenantHomeAgencyId } from "../../_shared/resolve-tenant-agency.ts";
import type { WebhookDb } from "../context.ts";
import type { FormMapping } from "../leadgen/integration.ts";
import {
  detectContactFields,
  type FacebookLead,
  fieldDataOf,
  leadNotes,
} from "../leadgen/lead-fields.ts";

/** The leads row of a mapped form; field mappings may set any column. */
export type MappedLeadRecord = {
  company_name?: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  source?: string;
  status?: string;
  agency_id?: string | null;
  client_id?: string | null;
  sales_person_id?: string | null;
  notes?: string;
  campaign_name?: string;
  [column: string]: unknown;
};

/** A mapped lead: its row, the form's answers and the routing fields. */
export type MappedLead = {
  record: MappedLeadRecord;
  fieldData: Record<string, string>;
  routingPayload: ReturnType<typeof buildLeadRoutingPayload>;
  salesPersonIds: Array<string>;
};

const DEFAULT_FIELD_MAPPINGS: Record<string, string> = {
  full_name: "contact_name",
  email: "email",
  phone_number: "phone",
};

/**
 * The lead row for a mapped form: the mapping's agency, client and sales
 * people, its field mappings, then name / email / phone fallbacks from the
 * usual field names and custom labels.
 */
export async function buildMappedLead(
  supabase: WebhookDb,
  input: {
    leadData: FacebookLead;
    leadgenId: string;
    formId: string;
    tenantId: string;
    formMapping: FormMapping;
  },
): Promise<MappedLead> {
  const { leadData, leadgenId, formId, tenantId, formMapping } = input;
  const fieldData = fieldDataOf(leadData);
  const fieldMappings = formMapping.field_mappings || DEFAULT_FIELD_MAPPINGS;

  // Support both legacy single and new multi-select
  const salesPersonIds: Array<string> =
    formMapping.sales_person_ids ||
    (formMapping.sales_person_id ? [formMapping.sales_person_id] : []);
  const routedClient = await resolveLeadClient(
    supabase,
    tenantId,
    formMapping.client_id,
  );
  const routingPayload = buildLeadRoutingPayload(routedClient, fieldData);
  const detected = detectContactFields(leadData, {
    name: null,
    phone: null,
    email: null,
  });

  const initialStage = await fetchFirstActiveLeadStageKey(supabase, tenantId);
  if (!initialStage.ok) {
    throw new Error(
      initialStage.reason === "query_failed"
        ? "Failed to load lead pipeline stages"
        : "No active lead pipeline stage configured for tenant",
    );
  }

  const record: MappedLeadRecord = {
    company_name:
      fieldData.company ||
      fieldData.full_name ||
      detected.name ||
      "Facebook Lead",
    source: "paid_ads",
    status: initialStage.stageKey,
    tenant_id: tenantId,
    agency_id: formMapping.agency_id || null,
    client_id: routedClient?.client_id || null,
    sales_person_id: salesPersonIds.length > 0 ? salesPersonIds[0] : null,
    facebook_form_id: formId,
    facebook_leadgen_id: leadgenId,
    form_data: fieldData,
    form_qa_summary: routingPayload.form_qa_summary,
    notes: leadNotes(leadgenId, formId, "Facebook Lead Ads", fieldData),
  };

  if (!record.agency_id && tenantId) {
    record.agency_id = await resolveTenantHomeAgencyId(supabase, tenantId);
  }

  for (const [fbField, dbField] of Object.entries(fieldMappings)) {
    if (fieldData[fbField]) {
      record[dbField] = fieldData[fbField];
    }
  }

  // Fallbacks when the field mappings did not set them
  if (!record.contact_name) {
    record.contact_name =
      fieldData.full_name ||
      `${fieldData.first_name || ""} ${fieldData.last_name || ""}`.trim() ||
      fieldData.name ||
      detected.name ||
      null;
  }
  if (!record.email) {
    record.email = fieldData.email || detected.email || null;
  }
  if (!record.phone) {
    record.phone =
      fieldData.phone_number || fieldData.phone || detected.phone || null;
  }

  return { record, fieldData, routingPayload, salesPersonIds };
}
