import { toPublicTableSettings } from "../_shared/share-links/public-table-settings.ts";
import { type ShareDb, jsonResponse } from "./http.ts";
import {
  shareTableAdAccountLinks,
  supabaseShareAdAccountReads,
} from "./share-ad-account-links.ts";
import type { ShareTable, StoredRow } from "./share.ts";

const PAGE_SIZE = 1000;

/** A crm_records row; only its data's date is read here. */
type RecordRow = StoredRow & { data?: { date?: string } | null };

/** The request's report window; a null start means all records. */
export type ShareWindow = { startDate: string | null; endDate: string | null };

/** A table share's records in the window, with its fields and ad account links. */
export async function serveTableShare(
  supabase: ShareDb,
  table: ShareTable,
  window: ShareWindow,
  agencyName: string | null,
  fields: Array<StoredRow> | null,
): Promise<Response> {
  // Read beside the records; it never rejects (a failure shows no button).
  const adAccountLinksPromise = shareTableAdAccountLinks(
    table,
    supabaseShareAdAccountReads(supabase),
  );
  const allRecords = await fetchAllRecords(supabase, table.id);

  return jsonResponse({
    table: {
      id: table.id,
      name: table.name,
      integration_type: table.integration_type,
      // The report's goal reads the "איקומרס" category too (AIO-494).
      category: table.category ?? null,
      integration_settings: toPublicTableSettings(table.integration_settings),
      agency_name: agencyName,
    },
    fields: fields || [],
    records: filterRecordsByWindow(allRecords, window),
    ad_account_links: await adAccountLinksPromise,
    has_email_restriction: false,
  });
}

/** Every record of the table, newest first, past the 1,000-row default limit. */
async function fetchAllRecords(
  supabase: ShareDb,
  tableId: string,
): Promise<Array<RecordRow>> {
  const allRecords: Array<RecordRow> = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data: page, error } = await supabase
      .from("crm_records")
      .select("*")
      .eq("table_id", tableId)
      .order("created_at", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error("Error fetching records page:", error);
      break;
    }
    if (!page || page.length === 0) {
      break;
    }
    allRecords.push(...page);
    if (page.length < PAGE_SIZE) {
      break;
    }
  }
  return allRecords;
}

/**
 * Filters by `record.data.date` only, as the internal DynamicTableView does.
 * Records without a date stay; a null start keeps everything.
 */
function filterRecordsByWindow(
  allRecords: Array<RecordRow>,
  { startDate, endDate }: ShareWindow,
): Array<RecordRow> {
  if (!startDate) {
    return allRecords;
  }
  return allRecords.filter((r) => {
    const recordDate = r.data?.date;
    if (!recordDate) {
      return true;
    }
    if (endDate) {
      return recordDate >= startDate && recordDate <= endDate;
    }
    return recordDate >= startDate;
  });
}
