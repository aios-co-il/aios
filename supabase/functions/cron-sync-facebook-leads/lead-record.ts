// The CRM lead row an integration-mapped Facebook lead becomes.
import type { FormMapping } from "./sync-context.ts";

const DEFAULT_COMPANY = "ליד מפייסבוק";

function firstMatching(
  fieldData: Record<string, string>,
  pattern: RegExp,
): string | null {
  return Object.entries(fieldData).find(([k]) => pattern.test(k))?.[1] ?? null;
}

/**
 * The lead row: base columns, then the form's field mappings. On the first
 * page of a form's leads, name/phone/email also fall back to common Facebook
 * field names; later pages (pagination) only fall back for the company name.
 */
export function buildLeadRecord(params: {
  tenantId: string;
  formId: string;
  leadgenId: string;
  mapping: FormMapping;
  fbLead: any;
  fieldData: Record<string, string>;
  clientId: string | null;
  formQaSummary: unknown;
  firstPage: boolean;
}): Record<string, any> {
  const { formId, leadgenId, mapping, fbLead, fieldData } = params;
  const leadRecord: Record<string, any> = {
    tenant_id: params.tenantId,
    agency_id: mapping.agency_id,
    client_id: params.clientId,
    sales_person_id:
      mapping.sales_person_id && mapping.sales_person_id !== "none"
        ? mapping.sales_person_id
        : null,
    source: "paid_ads",
    status: "new",
    facebook_form_id: formId,
    facebook_leadgen_id: leadgenId,
    form_data: fieldData,
    form_qa_summary: params.formQaSummary,
    notes: `leadgen_id: ${leadgenId}\nFacebook Form: ${mapping.form_name || formId}\nForm ID: ${formId}\nCreated: ${fbLead.created_time || "unknown"}`,
    company_name: DEFAULT_COMPANY,
  };

  // Apply field mappings (if configured)
  const fieldMappings = mapping.field_mappings || {};
  for (const [fbFieldName, systemField] of Object.entries(fieldMappings)) {
    if (systemField && systemField !== "skip" && fieldData[fbFieldName]) {
      if (systemField === "notes") {
        leadRecord.notes += `\n${fbFieldName}: ${fieldData[fbFieldName]}`;
      } else {
        leadRecord[systemField] = fieldData[fbFieldName];
      }
    }
  }

  if (!params.firstPage) {
    if (
      !leadRecord.company_name ||
      leadRecord.company_name === DEFAULT_COMPANY
    ) {
      leadRecord.company_name =
        leadRecord.contact_name ||
        fieldData["full_name"] ||
        fieldData["name"] ||
        DEFAULT_COMPANY;
    }
    return leadRecord;
  }

  // Heuristic fallback: extract name/phone/email from common FB field names if not already set
  const heurName =
    fieldData["full_name"] ||
    fieldData["full name"] ||
    fieldData["name"] ||
    fieldData["first_name"] ||
    firstMatching(fieldData, /שם|name/i);
  const heurPhone =
    fieldData["phone_number"] ||
    fieldData["phone"] ||
    firstMatching(fieldData, /טלפון|נייד|phone/i);
  const heurEmail =
    fieldData["email"] ||
    fieldData["email_address"] ||
    firstMatching(fieldData, /אימייל|דוא|email|mail/i);
  if (!leadRecord.contact_name && heurName) {
    leadRecord.contact_name = heurName;
  }
  if (!leadRecord.phone && heurPhone) {
    leadRecord.phone = heurPhone;
  }
  if (!leadRecord.email && heurEmail) {
    leadRecord.email = heurEmail;
  }

  // Ensure company_name is set
  if (!leadRecord.company_name || leadRecord.company_name === DEFAULT_COMPANY) {
    leadRecord.company_name =
      leadRecord.contact_name || heurName || DEFAULT_COMPANY;
  }
  return leadRecord;
}
