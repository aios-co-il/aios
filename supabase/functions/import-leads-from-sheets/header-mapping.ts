/**
 * Which system field each sheet column fills: from the caller's fieldMap
 * (header -> field), else from known Hebrew and English header names.
 */

const LEGACY_COLUMNS: Record<string, string> = {
  שם: "company_name",
  "שם חברה": "company_name",
  טלפון: "phone",
  מייל: "email",
  אימייל: "email",
  "תאריך יצירה": "created_at",
  תאריך: "created_at",
  מקור: "source",
  סטטוס: "status",
  הערות: "notes",
  "איש קשר": "contact_name",
  company_name: "company_name",
  name: "company_name",
  phone: "phone",
  email: "email",
  created_at: "created_at",
  date: "created_at",
  source: "source",
  status: "status",
  notes: "notes",
  contact_name: "contact_name",
};

/** Column index -> system field. */
export function buildHeaderMapping(
  headers: Array<string>,
  fieldMap: unknown,
): Record<number, string> {
  const headerMapping: Record<number, string> = {};
  if (fieldMap && typeof fieldMap === "object") {
    const map = fieldMap as Record<string, string>;
    headers.forEach((header, index) => {
      const systemField = map[header] || map[header.trim()];
      if (systemField) {
        headerMapping[index] = systemField;
      }
    });
  } else {
    headers.forEach((header, index) => {
      const mapped = LEGACY_COLUMNS[header.toLowerCase()];
      if (mapped) {
        headerMapping[index] = mapped;
      }
    });
  }
  return headerMapping;
}
