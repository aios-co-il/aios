import { leadMatchesPhoneSearch } from "@/lib/leadPhone";
import type { ChatViewLead } from "./types";

/** Leads whose name, company, campaign or email contains the search, or whose phone matches it. */
export function filterListLeads(
  leads: Array<ChatViewLead>,
  searchQuery: string,
): Array<ChatViewLead> {
  if (!searchQuery.trim()) {
    return leads;
  }
  const q = searchQuery.trim();
  const qLower = q.toLowerCase();
  return leads.filter(
    (l) =>
      (l.contact_name || "").toLowerCase().includes(qLower) ||
      (l.company_name || "").toLowerCase().includes(qLower) ||
      (l.campaign_name || "").toLowerCase().includes(qLower) ||
      (l.email || "").toLowerCase().includes(qLower) ||
      leadMatchesPhoneSearch(l.phone, q),
  );
}
