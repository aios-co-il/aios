import type { EntityAssignmentSelection } from "@/components/shared/EntityAssignmentDialog";

type LeadNames = { contact_name?: string | null; company_name?: string | null };

/** The lead's contact, else its company. */
export function leadDisplayName(lead: LeadNames | null | undefined): string {
  return lead?.contact_name?.trim() || lead?.company_name?.trim() || "ליד";
}

const SUMMARY_SCOPES: Record<string, string> = {
  client: "client",
  lead: "lead",
  team: "campaigner",
  agency: "agency",
};

/** The zoom_recordings columns that replace any earlier assignment with this one. */
export function recordingAssignmentUpdate(
  selection: EntityAssignmentSelection,
  clients: ReadonlyArray<{ id: string; agency_id?: string | null }>,
) {
  const type = selection?.type;
  const targetId = selection?.ids[0] ?? null;
  const client = clients.find((candidate) => candidate.id === targetId);
  return {
    client_id: type === "client" ? targetId : null,
    lead_id: type === "lead" ? targetId : null,
    agency_id:
      type === "client"
        ? (client?.agency_id ?? null)
        : type === "agency"
          ? targetId
          : null,
    campaigner_ids: type === "team" ? (selection?.ids ?? []) : [],
    suggested_client_id: null,
    summary_scope: type ? (SUMMARY_SCOPES[type] ?? null) : null,
  };
}

/** A PostgREST or() filter for leads whose contact or company contains the term literally. */
export function leadSearchFilter(term: string): string {
  const pattern = `%${term.trim().replace(/[\\%_]/g, "\\$&")}%`;
  const quoted = `"${pattern.replace(/[\\"]/g, "\\$&")}"`;
  return `contact_name.ilike.${quoted},company_name.ilike.${quoted}`;
}
