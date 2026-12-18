/* eslint-disable @typescript-eslint/no-explicit-any -- spreadsheet rows and lead payloads are untyped */
// Shared types and constants of the lead import dialog.

/** One spreadsheet row, keyed by column name. */
export type SheetRow = Record<string, any>;

/** A lead the import builds, with its tags and update texts. */
export type ImportRow = {
  lead: any;
  tags: Array<string>;
  updates: Array<string>;
  /** The lead's values that came from the file or the chosen defaults. */
  fromFile?: Record<string, any>;
};

/** A lead status as the tenant has it. */
export type LeadStatusRow = {
  id?: string;
  status_key: string;
  label: string;
  color?: string | null;
};

/** A chat tag as the tenant has it. */
export type ChatTagRow = { id: string; name: string; color?: string | null };

/** The dialog's steps. */
export type Step = "upload" | "mapping" | "preview" | "importing";

/** Which system field a spreadsheet column fills (null: skipped). */
export interface FieldMapping {
  csvColumn: string;
  systemField: string | null;
}

/** A status or tag the import will create, with its color. */
export interface NewValueItem {
  value: string;
  color: string;
  type: "status" | "tag";
}

export const DEFAULT_COLORS = [
  "#3B82F6", // blue
  "#10B981", // green
  "#F59E0B", // amber
  "#EF4444", // red
  "#8B5CF6", // purple
  "#EC4899", // pink
  "#6B7280", // gray
  "#14B8A6", // teal
];

export const BASE_SYSTEM_FIELDS = [
  { key: "company_name", label: "שם העסק" },
  { key: "contact_name", label: "שם איש קשר" },
  { key: "email", label: "אימייל" },
  { key: "phone", label: "טלפון" },
  { key: "source", label: "מקור הגעה" },
  { key: "status", label: "סטטוס (פייפליין)" },
  { key: "response_status", label: "סטטוס תגובה" },
  { key: "tags", label: "תגיות" },
  { key: "notes", label: "הערות" },
  { key: "products", label: "מוצרים" },
  { key: "campaign_name", label: "שם קמפיין" },
  { key: "industry", label: "תעשייה/תחום" },
  { key: "monthly_budget", label: 'תקציב חד"פ' },
  { key: "three_month_budget", label: "הצעה 3 חודשים" },
  { key: "estimated_deal_value", label: "שווי עסקה" },
  { key: "proposal_date", label: "תאריך הצעה" },
  { key: "meeting_date", label: "תאריך פגישה" },
  { key: "won_date", label: "תאריך סגירה" },
  { key: "follow_up_date", label: "תאריך לחזרה" },
  { key: "created_at", label: "תאריך יצירה" },
  { key: "folder_link", label: "קישור לתיקייה" },
  { key: "updates", label: "עדכונים" },
];

/** Whether a column is one of the numbered update columns (עדכון 1-21). */
export function isUpdateColumn(colName: string): boolean {
  const normalized = colName.trim().toLowerCase();
  // Match "עדכון X" or "update X" patterns
  const hebrewMatch = normalized.match(/^עדכון\s*(\d+)$/);
  const englishMatch = normalized.match(/^update\s*(\d+)$/i);
  return !!(hebrewMatch || englishMatch);
}

/** The dialog state the actions read. */
export type ImportState = {
  fileName: string;
  rawData: Array<SheetRow>;
  mappings: Array<FieldMapping>;
  defaultAgencyId: string;
  defaultSalesPersonId: string;
  newValues: Array<NewValueItem>;
};

/** The state setters the actions call. */
export type ImportSetters = {
  setStep: (s: Step) => void;
  setIsLoading: (v: boolean) => void;
  setFileName: (v: string) => void;
  setRawData: (v: Array<SheetRow>) => void;
  setCsvColumns: (v: Array<string>) => void;
  setMappings: (v: Array<FieldMapping>) => void;
  setImportResult: (v: {
    updates: number;
    inserts: number;
    leadUpdates?: number;
  }) => void;
};
