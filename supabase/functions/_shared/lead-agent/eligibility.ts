import { fetchActiveLeadPipelineStages } from "../lead-pipeline-stage.ts";
import { notRelevantStatusKeys } from "../leads/not-relevant.ts";
import type { DbClient } from "../supabase-clients.ts";
import type { MessageRow } from "./conversation.ts";
import type { LeadCard } from "./lead.ts";

/** What this org's stages and statuses mean for its timed messages. */
export type OrgRules = {
  /** The stages of a lead nobody took further than the first message. */
  untouchedStages: Array<string>;
  /** Response statuses that mean "not relevant". */
  notRelevant: Array<string>;
};

/** Reads the org's rules; throws when a read fails, so nothing goes out by mistake. */
export async function loadOrgRules(
  db: DbClient,
  tenantId: string,
): Promise<OrgRules> {
  const [stages, statuses] = await Promise.all([
    fetchActiveLeadPipelineStages(db, tenantId),
    db
      .from("lead_statuses")
      .select("status_key, label")
      .eq("tenant_id", tenantId),
  ]);
  if (!stages.ok) {
    throw new Error("lead agent: stages: the read failed");
  }
  if (statuses.error) {
    throw new Error(`lead agent: response statuses: ${statuses.error.message}`);
  }
  return {
    // The first message itself moves a new lead to "contacted".
    untouchedStages: [
      ...stages.stages.slice(0, 1).map((stage) => stage.stage_key),
      "contacted",
    ],
    notRelevant: notRelevantStatusKeys(statuses.data),
  };
}

/** Did a person mark the lead as not relevant? */
export function isNotRelevant(rules: OrgRules, lead: LeadCard): boolean {
  return rules.notRelevant.includes(lead.response_status ?? "");
}

/** Does the lead's card still allow a follow-up: no meeting, not moved on, not marked off? */
export function cardAllowsFollowUp(rules: OrgRules, lead: LeadCard): boolean {
  return (
    !lead.meeting_date &&
    rules.untouchedStages.includes(lead.status) &&
    !isNotRelevant(rules, lead)
  );
}

/** Did the lead write, even a picture, or did a person write to them from AIOS? */
export function someoneWrote(messages: Array<MessageRow>): boolean {
  return messages.some(
    (row) => row.direction === "inbound" || row.send_kind === "chat",
  );
}
