export type LeadTableColumnField = {
  key: string;
  label: string;
  type: string;
  /** Always shown in the CRM table; cannot be hidden. */
  required: boolean;
  /** Missing org preference. Current columns stay on; added columns stay off. */
  defaultVisible?: boolean;
  /** Stored apart from the form field so a hidden column does not hide the form. */
  visibilityKey?: string;
};

export const LEAD_TABLE_COLUMN_PREF_PREFIX = "table_column:";

export function isLeadTableColumnPreferenceKey(fieldKey: string): boolean {
  return fieldKey.startsWith(LEAD_TABLE_COLUMN_PREF_PREFIX);
}

export function leadTableColumnVisibilityKey(field: {
  key: string;
  visibilityKey?: string;
}): string {
  return field.visibilityKey ?? field.key;
}

export const LEAD_TABLE_COLUMN_FIELDS: Array<LeadTableColumnField> = [
  { key: "contact_name", label: "שם", type: "text", required: true },
  { key: "created_at", label: "תאריך", type: "date", required: false },
  { key: "sales_person", label: "משתמש", type: "text", required: false },
  { key: "phone", label: "טלפון", type: "phone", required: false },
  { key: "company_name", label: "שם חברה", type: "text", required: false },
  { key: "campaign_name", label: "שם קמפיין", type: "text", required: false },
  { key: "source", label: "מקור הליד", type: "select", required: false },
  { key: "status", label: "שלב במשפך", type: "select", required: false },
  { key: "response_status", label: "סטטוס", type: "select", required: false },
  { key: "tags", label: "תגיות", type: "text", required: false },
  {
    key: "follow_up_date",
    label: "תאריך לחזרה",
    type: "date",
    required: false,
  },
  { key: "actions", label: "פעולות", type: "text", required: true },
  extraColumn("email", "אימייל", "email"),
  extraColumn("notes", "הערות", "textarea"),
  extraColumn("industry", "תחום עיסוק", "text"),
  extraColumn("products", "מוצרים", "text"),
  extraColumn("monthly_budget", "תקציב", "number"),
  extraColumn("three_month_budget", "הצעה 3 חודשים", "number"),
  extraColumn("estimated_deal_value", "שווי עסקה", "number"),
  extraColumn("proposal_date", "תאריך הצעה", "date"),
  extraColumn("won_date", "תאריך סגירה", "date"),
  extraColumn("meeting_date", "תאריך פגישה", "date"),
  extraColumn("meeting_time", "שעת פגישה", "text"),
  extraColumn("meeting_location", "מיקום פגישה", "text"),
  extraColumn("folder_link", "קישור לתיקייה", "text"),
  extraColumn("lost_reason", "סיבת אובדן", "text"),
  extraColumn("files", "קבצים", "text"),
  extraColumn("call_recording", "הקלטת שיחה", "text"),
];

function extraColumn(
  key: string,
  label: string,
  type: string,
): LeadTableColumnField {
  return {
    key,
    label,
    type,
    required: false,
    defaultVisible: false,
    visibilityKey: `${LEAD_TABLE_COLUMN_PREF_PREFIX}${key}`,
  };
}

export const LEAD_TABLE_TOGGLEABLE_COLUMNS = LEAD_TABLE_COLUMN_FIELDS.filter(
  (field) => !field.required,
);

/** Added columns. Hidden until the org turns them on. */
export const LEAD_TABLE_OPTIONAL_COLUMNS = LEAD_TABLE_COLUMN_FIELDS.filter(
  (field) => field.defaultVisible === false,
);

export function isLeadTableColumnVisible(
  fieldKey: string,
  isFieldVisible: (key: string, defaultVisible?: boolean) => boolean,
): boolean {
  const field = LEAD_TABLE_COLUMN_FIELDS.find((item) => item.key === fieldKey);
  if (field?.required) {
    return true;
  }
  return isFieldVisible(
    field ? leadTableColumnVisibilityKey(field) : fieldKey,
    field?.defaultVisible ?? true,
  );
}
