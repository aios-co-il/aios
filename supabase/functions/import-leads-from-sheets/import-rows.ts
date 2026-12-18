/**
 * Imports a sheet's data rows as the tenant's leads, row by row: a row that
 * fails is listed in errors and the import goes on.
 */
import type { ImportCaller } from "./caller.ts";
import { isEmptyRow, rowValues, toLeadData } from "./lead-fields.ts";
import { findExistingLead } from "./lead-match.ts";
import { saveLead } from "./lead-write.ts";
import { addNotesUpdate } from "./notes-update.ts";
import { loadStatusMappings } from "./statuses.ts";

export type ImportCounts = {
  imported: number;
  updated: number;
  updatesAdded: number;
  errors: Array<string>;
};

/** Saves every data row (rows[1..]) and counts what changed. */
export async function importRows(
  caller: ImportCaller,
  rows: Array<Array<unknown>>,
  headerMapping: Record<number, string>,
  options: { agencyId: unknown; addNotesAsUpdates: boolean },
): Promise<ImportCounts> {
  const { admin, tenantId } = caller;
  const statusMappings = await loadStatusMappings(admin, tenantId);
  const counts: ImportCounts = {
    imported: 0,
    updated: 0,
    updatesAdded: 0,
    errors: [],
  };
  for (let i = 1; i < rows.length; i++) {
    const rowData = rowValues(rows[i], headerMapping);
    if (isEmptyRow(rowData)) {
      continue;
    }
    const leadData = toLeadData(
      rowData,
      tenantId,
      options.agencyId,
      statusMappings,
    );
    if (!leadData) {
      continue;
    }
    try {
      const existingLead = await findExistingLead(admin, tenantId, leadData);
      const saved = await saveLead(admin, existingLead, leadData);
      if (saved.change === "updated") {
        counts.updated++;
      } else if (saved.change === "inserted") {
        counts.imported++;
      }
      if (options.addNotesAsUpdates && rowData.notes && rowData.notes.trim()) {
        const added = await addNotesUpdate(caller, saved.leadId, rowData.notes);
        counts.updatesAdded += added ? 1 : 0;
      }
    } catch (error) {
      console.error(`Error processing row ${i + 1}:`, error);
      counts.errors.push(
        `Row ${i + 1}: ${(error as { message?: string }).message}`,
      );
    }
  }
  return counts;
}
