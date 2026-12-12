// Pure helpers for enrolling existing leads into a flow by hand (AIO-707).
import type { Tables } from "@/integrations/supabase/types";

import { buildLeadStatusChangedData } from "../../../../supabase/functions/_shared/automation-status/records.ts";

/** The lead columns an enrollment reads. */
export type EnrollLead = Pick<
  Tables<"leads">,
  | "id"
  | "tenant_id"
  | "status"
  | "response_status"
  | "contact_name"
  | "company_name"
  | "phone"
  | "email"
  | "agency_id"
  | "sales_person_id"
>;

/** How one lead's run ended. */
export type EnrollOutcome = "ran" | "skipped" | "failed";

/** The pipeline stage a flow's trigger step filters on, if it names one. */
export function triggerStage(
  triggerConfigs: Array<Record<string, unknown> | null | undefined>,
): string | null {
  for (const config of triggerConfigs) {
    if (config?.filter_status_kind !== "pipeline_stage") {
      continue;
    }
    const stage = config.filter_status;
    if (typeof stage === "string" && stage) {
      return stage;
    }
  }
  return null;
}

/** Leads without an excluded response status, in their original order. */
export function eligibleLeads(
  leads: Array<EnrollLead>,
  excludedResponseStatuses: ReadonlyArray<string>,
): Array<EnrollLead> {
  return leads.filter(
    (lead) =>
      lead.response_status === null ||
      !excludedResponseStatuses.includes(lead.response_status),
  );
}

/** The leads ticked when the list loads: every lead the flow has not reached yet. */
export function initialSelection(
  leads: Array<EnrollLead>,
  reachedLeadIds: ReadonlySet<string>,
): Set<string> {
  return new Set(
    leads.filter((lead) => !reachedLeadIds.has(lead.id)).map((l) => l.id),
  );
}

/**
 * The run payload: the lead entering its current stage. Delay steps build their
 * "still in the same status" guard from it, as for a real stage change.
 */
export function enrollmentPayload(lead: EnrollLead) {
  return buildLeadStatusChangedData({
    id: lead.id,
    kind: "pipeline_stage",
    newStatus: lead.status ?? "",
    oldStatus: lead.status,
    contact_name: lead.contact_name,
    company_name: lead.company_name,
    phone: lead.phone,
    email: lead.email,
    agency_id: lead.agency_id,
    sales_person_id: lead.sales_person_id,
    tenant_id: lead.tenant_id,
  });
}

/** The part of trigger-automation's answer an enrollment reads. */
type RunReply = {
  results?: Array<{ success?: boolean; skipped?: boolean } | null>;
} | null;

/** Reads trigger-automation's answer for one lead. */
export function runOutcome(reply: RunReply): EnrollOutcome {
  const result = reply?.results?.[0];
  if (!result || result.skipped) {
    return "skipped";
  }
  return result.success === true ? "ran" : "failed";
}
