/**
 * How one sheet cell lands on a lead: text as is, emails with an @, phones
 * stripped to digits and +-, sources and statuses mapped, money above zero,
 * and dates read by parse-date.ts.
 */
import type { LeadFields } from "./lead-fields.ts";
import { parseCreatedAt, parseDate } from "./parse-date.ts";

// Source mappings
const sourceMappings: Record<string, string> = {
  facebook: "facebook",
  פייסבוק: "facebook",
  website: "website",
  אתר: "website",
  referral: "referral",
  הפניה: "referral",
  linkedin: "linkedin",
  לינקדאין: "linkedin",
  other: "other",
  אחר: "other",
};

/** Sets the lead fields one non-empty cell value fills. */
export function setField(
  leadData: LeadFields,
  field: string,
  strValue: string,
  statusMappings: Record<string, string>,
): void {
  switch (field) {
    case "company_name":
    case "contact_name":
    case "notes":
    case "products":
    case "campaign_name":
    case "industry":
    case "folder_link":
      leadData[field] = strValue;
      break;
    case "email":
      if (strValue.includes("@")) {
        leadData.email = strValue;
      }
      break;
    case "phone":
      leadData.phone = strValue.replace(/[^\d+\-\s]/g, "");
      break;
    case "source":
      leadData.source = sourceMappings[strValue.toLowerCase()] || "other";
      break;
    case "status": {
      // Map status to response_status using dynamic tenant statuses
      const matchedStatus = statusMappings[strValue.toLowerCase().trim()];
      if (matchedStatus) {
        leadData.response_status = matchedStatus;
      }
      // Don't set a default - leave as null if not matched
      break;
    }
    case "monthly_budget":
    case "three_month_budget":
    case "estimated_deal_value": {
      const num = parseFloat(strValue.replace(/[^\d.-]/g, ""));
      if (!isNaN(num) && num > 0) {
        leadData[field] = num;
      }
      break;
    }
    case "created_at": {
      const createdAt = parseCreatedAt(strValue);
      if (createdAt) {
        leadData.created_at = createdAt;
      }
      break;
    }
    case "proposal_date": {
      const propDate = parseDate(strValue);
      if (propDate) {
        leadData.proposal_date = propDate;
        leadData.proposal_sent_date = propDate;
      }
      break;
    }
    case "won_date": {
      const wonDate = parseDate(strValue);
      if (wonDate) {
        leadData.won_date = wonDate;
        leadData.sale_date = wonDate;
        leadData.closing_date = wonDate;
        // Don't automatically set status to 'closed' - let the user control pipeline stages
      }
      break;
    }
  }
}
