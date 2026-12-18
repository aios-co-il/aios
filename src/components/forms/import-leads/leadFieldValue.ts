/* eslint-disable @typescript-eslint/no-explicit-any -- the lead payload is untyped */
import { classifyLeadImportStatus, inferLeadSource } from "@/lib/leadFields";
import { parseImportDate } from "./parseImportDate";
import type { LeadStatusRow } from "./types";

/**
 * Sets the lead's pipeline and/or response status from one status cell;
 * labels of statuses created by this import count too.
 */
function applyImportedStatus(
  lead: any,
  strValue: string,
  statusKeyMap: Record<string, string>,
  existingStatuses: Array<LeadStatusRow>,
) {
  const classified = classifyLeadImportStatus(strValue, [
    ...existingStatuses,
    ...Object.entries(statusKeyMap).map(([label, status_key]) => ({
      status_key,
      label,
    })),
  ]);
  if (classified.pipelineStatus) {
    lead.status = classified.pipelineStatus;
  }
  if (classified.responseStatus) {
    lead.response_status = classified.responseStatus;
    return;
  }
  const createdKey = statusKeyMap[strValue.toLowerCase()];
  if (createdKey && !classified.pipelineStatus) {
    lead.response_status = createdKey;
  }
}

/**
 * Writes one non-empty cell into the lead by the field its column maps to.
 * A tags cell is not a lead field: its tags are returned for the caller to
 * collect.
 */
export function applyLeadField(
  lead: any,
  sysField: string,
  strValue: string,
  statusKeyMap: Record<string, string>,
  existingStatuses: Array<LeadStatusRow>,
): Array<string> {
  switch (sysField) {
    case "company_name":
    case "contact_name":
    case "notes":
    case "products":
    case "industry":
    case "folder_link":
      lead[sysField] = strValue;
      break;
    case "campaign_name":
      lead.campaign_name = strValue;
      break;
    case "email":
      if (strValue.includes("@")) {
        lead.email = strValue;
      }
      break;
    case "phone":
      lead.phone = strValue.replace(/[^\d+\-\s]/g, "");
      break;
    case "source":
      lead.source = inferLeadSource(strValue);
      if (!lead.campaign_name) {
        lead.campaign_name = strValue;
      }
      break;
    case "status":
      applyImportedStatus(lead, strValue, statusKeyMap, existingStatuses);
      break;
    case "response_status": {
      applyImportedStatus(lead, strValue, statusKeyMap, existingStatuses);
      break;
    }
    case "tags": {
      // Parse tags and ACCUMULATE from multiple columns
      const newTags = strValue
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t);
      return newTags;
    }
    case "updates":
      // Already handled separately
      break;
    case "monthly_budget":
    case "three_month_budget":
    case "estimated_deal_value": {
      const num = parseFloat(strValue.replace(/[^\d.-]/g, ""));
      if (!isNaN(num) && num > 0) {
        lead[sysField] = num;
      }
      break;
    }
    case "created_at": {
      const createdDate = parseImportDate(strValue);
      if (createdDate) {
        lead.created_at = createdDate + "T00:00:00Z";
      }
      break;
    }
    case "proposal_date": {
      const propDate = parseImportDate(strValue);
      if (propDate) {
        lead.proposal_date = propDate;
        lead.proposal_sent_date = propDate;
      }
      break;
    }
    case "follow_up_date": {
      const followUpDate = parseImportDate(strValue);
      if (followUpDate) {
        lead.follow_up_date = followUpDate;
      }
      break;
    }
    case "meeting_date": {
      const meetingDate = parseImportDate(strValue);
      if (meetingDate) {
        lead.meeting_date = meetingDate;
      }
      break;
    }
    case "won_date": {
      const wonDate = parseImportDate(strValue);
      if (wonDate) {
        lead.won_date = wonDate;
        lead.sale_date = wonDate;
        lead.closing_date = wonDate;
        lead.status = "closed";
      }
      break;
    }
  }
  return [];
}
