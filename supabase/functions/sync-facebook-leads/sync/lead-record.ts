import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { TablesInsert } from "../../_shared/database.types.ts";
import { fetchFirstActiveLeadStageKey } from "../../_shared/lead-pipeline-stage.ts";
import {
  applyFieldMappings,
  type FieldMappings,
  type LeadContact,
} from "../form-field-mappings.ts";

/** A form's saved mapping in the integration settings. */
export type FormMapping = {
  sales_person_ids?: Array<string>;
  sales_person_id?: string;
  agency_id?: string;
  tag_id?: string;
  field_mappings?: unknown;
};

/** The lead row a pulled lead becomes; field mappings write any leads column by name. */
export type LeadRecord = TablesInsert<"leads"> & Record<string, unknown>;

/** The form's sales people: the multi-select list, else the legacy single one. */
export function salesPersonIdsOf(formMapping: FormMapping): Array<string> {
  return (
    formMapping.sales_person_ids ||
    (formMapping.sales_person_id ? [formMapping.sales_person_id] : [])
  );
}

/** The notes block: Facebook ids, then one fb_ line per answered field (automation tests resolve {{fb_*}} from these). */
function leadNotes(
  leadgenId: string,
  formId: string,
  createdTime: string,
  fieldData: Record<string, string>,
): string {
  return [
    `Facebook Lead ID: ${leadgenId}`,
    `Form ID: ${formId}`,
    `Source: Facebook Lead Ads`,
    `Created: ${createdTime}`,
    ...Object.entries(fieldData)
      .filter(([, v]) => v)
      .map(([k, v]) => `fb_${k}: ${v}`),
  ].join("\n");
}

/** The lead row for a pulled lead, with the form's field mappings and contact fallbacks applied. */
export async function leadRecordOf(
  supabase: SupabaseClient,
  input: {
    tenantId: string;
    formId: string;
    leadgenId: string;
    createdTime: string;
    fieldData: Record<string, string>;
    formMapping: FormMapping;
    contact: LeadContact & { fieldMappings: FieldMappings };
  },
): Promise<LeadRecord> {
  const { fieldData, formMapping, contact } = input;
  const initialStage = await fetchFirstActiveLeadStageKey(
    supabase,
    input.tenantId,
  );
  if (!initialStage.ok) {
    throw new Error(
      initialStage.reason === "query_failed"
        ? "Failed to load lead pipeline stages"
        : "No active lead pipeline stage configured for tenant",
    );
  }
  const salesPersonIds = salesPersonIdsOf(formMapping);
  const leadRecord: LeadRecord = {
    company_name:
      fieldData.company ||
      fieldData.full_name ||
      fieldData.first_name ||
      "Facebook Lead",
    source: "paid_ads",
    status: initialStage.stageKey,
    tenant_id: input.tenantId,
    agency_id: formMapping.agency_id || null,
    // The first sales person stays on the lead for backwards compatibility.
    sales_person_id: salesPersonIds.length > 0 ? salesPersonIds[0] : null,
    facebook_form_id: input.formId,
    facebook_leadgen_id: input.leadgenId,
    form_data: fieldData,
    notes: leadNotes(
      input.leadgenId,
      input.formId,
      input.createdTime,
      fieldData,
    ),
  };

  applyFieldMappings(leadRecord, fieldData, contact.fieldMappings);

  if (!leadRecord.contact_name) {
    leadRecord.contact_name =
      fieldData.full_name ||
      `${fieldData.first_name || ""} ${fieldData.last_name || ""}`.trim() ||
      fieldData.name ||
      null;
  }
  leadRecord.email ||= contact.email || null;
  leadRecord.phone ||= contact.phone || null;
  return leadRecord;
}
