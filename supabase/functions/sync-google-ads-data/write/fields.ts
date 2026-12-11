import type { SyncDb } from "../context.ts";

/** The report's columns, in position order: key, Hebrew name, type. */
const REPORT_FIELDS: ReadonlyArray<[string, string, string]> = [
  ["date", "תאריך", "date"],
  ["campaign_name", "שם הקמפיין", "text"],
  ["campaign_id", "מזהה קמפיין", "text"],
  ["impressions", "חשיפות", "number"],
  ["clicks", "קליקים", "number"],
  ["ctr", "אחוז קליקים", "number"],
  ["cpc", "עלות לקליק", "number"],
  ["cost", "הוצאה", "number"],
  ["conversions", "המרות", "number"],
  ["conversions_value", "ערך המרות", "number"],
  ["all_conversions", "כל ההמרות", "number"],
  ["all_conversions_value", "ערך כל ההמרות", "number"],
  ["cost_per_conversion", "עלות להמרה", "number"],
  ["roas", "ROAS", "number"],
  ["add_to_cart", "הוספות לעגלה", "number"],
  ["verified_leads", "לידים באתר", "number"],
];

/** Creates each missing report column (admin client: the table may belong to another tenant). */
export async function ensureReportFields(
  admin: SyncDb,
  tableId: string,
): Promise<void> {
  for (let i = 0; i < REPORT_FIELDS.length; i++) {
    const [key, name, type] = REPORT_FIELDS[i];
    const { data: existingField } = await admin
      .from("crm_fields")
      .select("id")
      .eq("table_id", tableId)
      .eq("key", key)
      .maybeSingle();
    if (existingField) {
      continue;
    }
    const { error: fieldErr } = await admin.from("crm_fields").insert({
      table_id: tableId,
      key,
      name,
      type,
      position: i,
    });
    if (fieldErr) {
      console.error(
        `[sync-google-ads] field insert error for ${key}:`,
        fieldErr.message,
      );
    }
  }
}
