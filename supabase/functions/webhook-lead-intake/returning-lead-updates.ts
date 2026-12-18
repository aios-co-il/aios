import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Tables } from "../_shared/database.types.ts";
import { fetchFirstActiveLeadStageKey } from "../_shared/lead-pipeline-stage.ts";
import { unarchiveExistingLead } from "../_shared/unarchive-lead.ts";
import { applyRepeatInboundReopen } from "../_shared/lead-repeat-reopen.ts";
import type { LeadPayload } from "./lead-payload.ts";
import { returningLeadStatusUpdate } from "./returning-lead.ts";

/**
 * Updates for a returning lead: fills fields the lead lacks, appends new
 * notes, unarchives it and reopens it as a repeat inbound.
 */
export async function returningLeadUpdates(
  supabase: SupabaseClient,
  tenantId: string | null,
  existingLead: Tables<"leads">,
  payload: LeadPayload,
  sentSource: string | null,
  // deno-lint-ignore no-explicit-any
): Promise<{ updates: Record<string, any>; hasUpdates: boolean }> {
  const updates: Record<string, any> = {};
  let hasUpdates = false;

  // Only update fields that are empty in existing lead but have values in payload
  if (!existingLead.contact_name && payload.contact_name) {
    updates.contact_name = payload.contact_name;
    hasUpdates = true;
  }
  if (!existingLead.email && payload.email) {
    updates.email = payload.email;
    hasUpdates = true;
  }
  if (!existingLead.phone && payload.phone) {
    updates.phone = payload.phone;
    hasUpdates = true;
  }
  if (!existingLead.monthly_budget && payload.monthly_budget) {
    updates.monthly_budget = payload.monthly_budget;
    hasUpdates = true;
  }
  if (!existingLead.three_month_budget && payload.three_month_budget) {
    updates.three_month_budget = payload.three_month_budget;
    hasUpdates = true;
  }
  if (!existingLead.products && payload.products) {
    updates.products = payload.products;
    hasUpdates = true;
  }
  if (!existingLead.industry && payload.industry) {
    updates.industry = payload.industry;
    hasUpdates = true;
  }
  if (!existingLead.campaign_name && payload.campaign_name) {
    updates.campaign_name = payload.campaign_name;
    hasUpdates = true;
  }
  if (!existingLead.manychat_subscriber_id && payload.manychat_subscriber_id) {
    updates.manychat_subscriber_id = payload.manychat_subscriber_id;
    hasUpdates = true;
  }

  // Append notes if there are new notes
  if (payload.notes && payload.notes.trim()) {
    const existingNotes = existingLead.notes || "";
    if (!existingNotes.includes(payload.notes.trim())) {
      updates.notes = existingNotes
        ? `${existingNotes}\n\n[${new Date().toISOString()}] ${payload.notes.trim()}`
        : payload.notes.trim();
      hasUpdates = true;
    }
  }

  if (
    tenantId &&
    (await unarchiveExistingLead(supabase, tenantId, existingLead, updates))
  ) {
    hasUpdates = true;
  }

  const firstActiveStageResult = tenantId
    ? await fetchFirstActiveLeadStageKey(supabase, tenantId)
    : null;
  const firstActiveStageKey =
    firstActiveStageResult?.ok === true
      ? firstActiveStageResult.stageKey
      : null;

  Object.assign(
    updates,
    applyRepeatInboundReopen(existingLead, { source: sentSource }),
  );
  Object.assign(
    updates,
    returningLeadStatusUpdate(existingLead, firstActiveStageKey),
  );
  hasUpdates = true;
  return { updates, hasUpdates };
}
