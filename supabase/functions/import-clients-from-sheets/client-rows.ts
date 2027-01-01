/** The sheet's data rows as clients rows of the tenant, and the rows skipped. */
import { readSheetRow, type SheetRow } from "./sheet-columns.ts";

/**
 * Rows with a name and an agency id; the others as numbered errors. A row
 * without an agency opens under the organization's default one, when it has one.
 */
export function collectClients(
  headers: Array<string>,
  dataRows: Array<Array<string>>,
  defaultAgencyId: string | null,
): { clients: Array<SheetRow>; errors: Array<string> } {
  const clients: Array<SheetRow> = [];
  const errors: Array<string> = [];
  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];
    if (!row || row.length === 0) {
      continue;
    }
    const client = readSheetRow(headers, row);
    if (!client.name) {
      errors.push(`Row ${i + 2}: Missing client name`);
      continue;
    }
    client.agency_id ||= defaultAgencyId;
    if (!client.agency_id) {
      errors.push(`Row ${i + 2}: Missing agency ID for client ${client.name}`);
      continue;
    }
    clients.push(client);
  }
  return { clients, errors };
}

/** One client as the clients row inserted for the tenant. */
export function toClientRow(c: SheetRow, tenantId: string) {
  return {
    name: c.name,
    agency_id: c.agency_id,
    phone: c.phone || null,
    email: c.email || null,
    folder_link: c.folder_link || null,
    monthly_budget: c.monthly_budget ? parseFloat(c.monthly_budget) : null,
    website: c.website || null,
    notes: c.notes || null,
    tier: c.tier || null,
    services: c.services && c.services.length > 0 ? c.services : null,
    meta_ads_account_id: c.meta_ads_account_id || null,
    google_ads_account_id: c.google_ads_account_id || null,
    tenant_id: tenantId,
  };
}
