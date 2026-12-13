import { format } from "date-fns";
import { he } from "date-fns/locale";
import type { TaskRelatedKind } from "@/lib/taskFilters";

export type TaskRelatedPick = {
  relatedKind: TaskRelatedKind;
  relatedId: string;
  relatedLabel: string;
};

export type ToolbarLead = {
  id: string;
  company_name: string | null;
  contact_name: string | null;
  created_at: string;
};

export function leadDisplayName(lead: {
  company_name: string | null;
  contact_name: string | null;
}): string {
  return (lead.company_name || lead.contact_name || "ליד ללא שם").trim();
}

/** The picker button's text for the current client/lead filter. */
export function relatedButtonLabel(
  relatedKind: TaskRelatedKind,
  relatedLabel: string,
): string {
  return relatedKind === "client"
    ? relatedLabel || "לקוח"
    : relatedKind === "lead"
      ? relatedLabel || "ליד"
      : relatedKind === "none"
        ? "ללא שיוך"
        : "לקוח או ליד";
}

/** The lead's creation day as dd/MM/yy, or empty when it has no valid date. */
export function leadDateLabel(createdAt: string): string {
  const created = createdAt ? new Date(createdAt) : null;
  return created && !Number.isNaN(created.getTime())
    ? format(created, "dd/MM/yy", { locale: he })
    : "";
}

/** Newest leads first. */
export function sortLeadsNewestFirst<T extends { created_at: string }>(
  leads: Array<T>,
): Array<T> {
  return [...leads].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
}
