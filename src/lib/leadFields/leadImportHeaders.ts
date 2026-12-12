import {
  looksLikePipelineStatusLabel,
  looksLikeResponseStatusLabel,
} from "./pipelineStatus";

export const LEAD_IMPORT_HEADER_MAP: Record<string, string> = {
  "שם העסק": "company_name",
  "שם החברה": "company_name",
  חברה: "company_name",
  עסק: "company_name",
  "שם עסק": "company_name",
  "שם העסק/חברה": "company_name",
  "שם איש קשר": "contact_name",
  "איש קשר": "contact_name",
  שם: "contact_name",
  "שם הלקוח": "company_name",
  לקוח: "company_name",
  טלפון: "phone",
  נייד: "phone",
  מייל: "email",
  אימייל: "email",
  מקור: "source",
  "מקור הגעה": "source",
  "מקור הליד": "source",
  סטטוס: "status",
  "סטטוס תגובה": "response_status",
  "סטטוס משני": "response_status",
  "סטטוס שני": "response_status",
  "סטטוס 2": "response_status",
  סטטוס2: "response_status",
  מענה: "response_status",
  תגיות: "tags",
  תג: "tags",
  "במה מתעניין": "tags",
  "מתעניין ב": "tags",
  קטגוריה: "tags",
  הערות: "notes",
  תקציב: "monthly_budget",
  'הצעה חד"פ': "monthly_budget",
  "הצעה חד״פ": "monthly_budget",
  "הצעה 3 חודשים": "three_month_budget",
  מוצרים: "products",
  תעשייה: "industry",
  פרסום: "industry",
  תחום: "industry",
  "נסיון בקמפיינים": "industry",
  "ניסיון בקמפיינים": "industry",
  קמפיין: "campaign_name",
  "שם קמפיין": "campaign_name",
  "שם הקמפיין": "campaign_name",
  "שם-קמפיין": "campaign_name",
  "תאריך לחזרה": "follow_up_date",
  "תאריך חזרה": "follow_up_date",
  לחזרה: "follow_up_date",
  "פולו אפ": "follow_up_date",
  "follow up": "follow_up_date",
  "תאריך יצירה": "created_at",
  תאריך: "created_at",
  "תאריך פגישה": "meeting_date",
  "תאריך הצעה": "proposal_date",
  נסגר: "won_date",
  "תאריך סגירה": "won_date",
  "שווי הצעות/הסכמים": "estimated_deal_value",
  "שווי עסקה": "estimated_deal_value",
  קישור: "folder_link",
  "קישור לתיקייה": "folder_link",
  company: "company_name",
  "company name": "company_name",
  company_name: "company_name",
  business: "company_name",
  contact: "contact_name",
  "contact name": "contact_name",
  contact_name: "contact_name",
  name: "contact_name",
  phone: "phone",
  mobile: "phone",
  email: "email",
  source: "source",
  "lead source": "source",
  status: "status",
  response_status: "response_status",
  "response status": "response_status",
  "secondary status": "response_status",
  secondary_status: "response_status",
  tags: "tags",
  tag: "tags",
  notes: "notes",
  budget: "monthly_budget",
  monthly_budget: "monthly_budget",
  products: "products",
  industry: "industry",
  campaign: "campaign_name",
  campaign_name: "campaign_name",
  "campaign name": "campaign_name",
  created_at: "created_at",
  created: "created_at",
  meeting_date: "meeting_date",
  "meeting date": "meeting_date",
  follow_up_date: "follow_up_date",
  follow_up: "follow_up_date",
  "follow up date": "follow_up_date",
  proposal_date: "proposal_date",
  won_date: "won_date",
  deal_value: "estimated_deal_value",
  folder_link: "folder_link",
};

export function autoDetectLeadImportField(
  columnName: string,
  sampleValues: Array<string> = [],
): string | null {
  const trimmed = columnName.replace(/^\uFEFF/, "").trim();
  const normalized = trimmed.toLowerCase();
  const detected =
    LEAD_IMPORT_HEADER_MAP[columnName] ||
    LEAD_IMPORT_HEADER_MAP[trimmed] ||
    LEAD_IMPORT_HEADER_MAP[normalized] ||
    null;

  if (detected === "status") {
    const samples = sampleValues.map((s) => String(s).trim()).filter(Boolean);
    if (samples.length > 0) {
      const pipelineHits = samples.filter((s) =>
        looksLikePipelineStatusLabel(s),
      ).length;
      const responseHits = samples.filter((s) =>
        looksLikeResponseStatusLabel(s),
      ).length;
      // Only remap the whole column when it is purely secondary statuses.
      if (responseHits > samples.length / 2 && pipelineHits === 0) {
        return "response_status";
      }
    }
  }

  return detected;
}
