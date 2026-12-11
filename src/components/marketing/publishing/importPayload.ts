import { normalize, normalizeClientName } from "./importCells";
import type { ClientOption, ImportRow, PublishingSite } from "./types";

/** Where the imported rows go and how their names map to AIOS records. */
type ImportTargets = {
  tenantId: string;
  importId: string;
  siteByKey: Map<string, PublishingSite>;
  clientByName: Map<string, ClientOption>;
};

/** The `publishing_articles` rows for the previewed tasks, keyed by a fingerprint of their source row. */
export function articleImportPayload(
  previewRows: Array<ImportRow>,
  { tenantId, importId, siteByKey, clientByName }: ImportTargets,
) {
  return previewRows.map((row) => ({
    tenant_id: tenantId,
    import_id: importId,
    site_id: siteByKey.get(row.siteKey)?.id ?? null,
    client_id:
      clientByName.get(normalizeClientName(row.customerName))?.id ?? null,
    customer_name: row.customerName || null,
    primary_keyword: row.primaryKeyword,
    proposed_topic: row.topic || null,
    target_url: row.targetUrl,
    anchor_text: row.primaryKeyword,
    category: row.category,
    status: "imported",
    source_month: row.sourceMonth,
    source_sheet: row.sheetName,
    source_row: row.rowNumber,
    row_fingerprint: `${row.sourceMonth}|${normalizeClientName(row.customerName)}|${normalize(row.primaryKeyword).toLowerCase()}|${normalize(row.targetUrl).toLowerCase()}|${normalize(row.topic).toLowerCase()}`,
  }));
}
