/** One sheet row read by its header names (English or Hebrew). */
import { mapPlatformToServices } from "./platform-services.ts";

export interface SheetRow {
  name?: string | null;
  agency_id?: string | null;
  phone?: string | null;
  email?: string | null;
  folder_link?: string | null;
  monthly_budget?: string | null;
  website?: string | null;
  notes?: string | null;
  tier?: string | null;
  services?: Array<string> | null;
  meta_ads_account_id?: string | null;
  google_ads_account_id?: string | null;
}

type TextField = Exclude<keyof SheetRow, "tier" | "services">;

/**
 * The plain text column each header name fills. Headers arrive lower-cased
 * and trimmed, so the old upper-case and space-led spellings never matched
 * and are gone.
 */
const TEXT_FIELDS: Record<string, TextField> = {
  name: "name",
  שם: "name",
  "שם עסק": "name",
  agency_id: "agency_id",
  "מזהה סוכנות": "agency_id",
  סוכנות: "agency_id",
  phone: "phone",
  טלפון: "phone",
  email: "email",
  אימייל: "email",
  folder_link: "folder_link",
  "קישור לתיקיה": "folder_link",
  monthly_budget: "monthly_budget",
  "תקציב חודשי": "monthly_budget",
  website: "website",
  אתר: "website",
  notes: "notes",
  הערות: "notes",
  meta_ads_account_id: "meta_ads_account_id",
  "חשבון מודעות meta": "meta_ads_account_id",
  google_ads_account_id: "google_ads_account_id",
  "חשבון google": "google_ads_account_id",
};
const TIER_HEADERS = ["tier", "רמת חשיבות"];
const PLATFORM_HEADERS = ["platform", "פלטפורמה", "פלפרמה"];

/** The client fields of one row under the (lower-cased, trimmed) headers. */
export function readSheetRow(
  headers: Array<string>,
  row: Array<string>,
): SheetRow {
  const client: SheetRow = {};
  headers.forEach((header: string, index: number) => {
    const value = row[index]?.trim() || null;
    if (Object.hasOwn(TEXT_FIELDS, header)) {
      client[TEXT_FIELDS[header]] = value;
    } else if (TIER_HEADERS.includes(header)) {
      // Accept A, B, C only
      if (value && ["A", "B", "C"].includes(value.toUpperCase())) {
        client.tier = value.toUpperCase();
      }
    } else if (PLATFORM_HEADERS.includes(header)) {
      client.services = mapPlatformToServices(value);
    }
  });
  return client;
}
