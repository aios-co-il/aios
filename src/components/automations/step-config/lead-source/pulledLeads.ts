import type { PulledLead } from "./types";

const FB_FIELDS_MARKER = "--- שדות טופס פייסבוק ---";
const LEAD_FIELDS = [
  "contact_name",
  "company_name",
  "phone",
  "email",
  "source",
  "status",
] as const;

interface LeadRow {
  id: string;
  created_at: string;
  notes?: string | null;
  [key: string]: unknown;
}

/** Local midnight that starts the pull range; undefined for "all". */
export function pullRangeStart(range: string, now: Date) {
  const daysBack: Record<string, number> = {
    today: 0,
    yesterday: 1,
    last_week: 7,
  };
  if (!(range in daysBack)) {
    return undefined;
  }
  const day = new Date(now);
  day.setDate(day.getDate() - daysBack[range]);
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
  ).toISOString();
}

/** The lead's own fields, plus fb_<question> for each answer in its notes. */
export function toPulledLead(lead: LeadRow): PulledLead {
  const fields: Record<string, string> = {};
  for (const key of LEAD_FIELDS) {
    if (lead[key]) {
      fields[key] = lead[key] as string;
    }
  }
  const fbFieldSection = (lead.notes || "").split(FB_FIELDS_MARKER)[1];
  if (fbFieldSection) {
    for (const line of fbFieldSection.trim().split("\n")) {
      const colonIdx = line.indexOf(":");
      if (colonIdx > 0) {
        const key = line.substring(0, colonIdx).trim();
        const value = line.substring(colonIdx + 1).trim();
        if (key && value) {
          fields[`fb_${key}`] = value;
        }
      }
    }
  }
  return {
    fields,
    name:
      (lead.company_name as string) || (lead.contact_name as string) || "ליד",
    date: new Date(lead.created_at).toLocaleDateString("he-IL"),
    id: lead.id,
  };
}
