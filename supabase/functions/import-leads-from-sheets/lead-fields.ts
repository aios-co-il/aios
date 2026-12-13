/**
 * A sheet row as lead fields: the cells mapped to system fields, skipped when
 * it names no one, and a company name filled from the contact, phone or email
 * when the row has none.
 */
import { setField } from "./field-values.ts";

export type LeadFields = Record<string, any>;

/** System field -> trimmed cell text, for the row's non-empty mapped cells. */
export function rowValues(
  row: Array<unknown>,
  headerMapping: Record<number, string>,
): LeadFields {
  const rowData: LeadFields = {};
  row.forEach((value, index) => {
    const field = headerMapping[index];
    if (field && value) {
      rowData[field] = String(value).trim();
    }
  });
  return rowData;
}

/** Whether the row names no company, phone, email or contact. */
export function isEmptyRow(rowData: LeadFields): boolean {
  return (
    !rowData.company_name &&
    !rowData.phone &&
    !rowData.email &&
    !rowData.contact_name
  );
}

/** The lead to save for the row, or null when nothing identifies it. */
export function toLeadData(
  rowData: LeadFields,
  tenantId: string,
  agencyId: unknown,
  statusMappings: Record<string, string>,
): LeadFields | null {
  const leadData: LeadFields = {
    tenant_id: tenantId,
    agency_id: agencyId || null,
  };
  for (const [field, value] of Object.entries(rowData)) {
    if (!value) {
      continue;
    }
    setField(leadData, field, String(value).trim(), statusMappings);
  }
  // Fallbacks
  if (!leadData.company_name) {
    if (rowData.contact_name) {
      leadData.company_name = rowData.contact_name;
    } else if (leadData.phone) {
      leadData.company_name = `ליד ${leadData.phone}`;
    } else if (leadData.email) {
      leadData.company_name = leadData.email.split("@")[0];
    } else {
      return null; // Skip row with no identifier
    }
  }
  return leadData;
}
