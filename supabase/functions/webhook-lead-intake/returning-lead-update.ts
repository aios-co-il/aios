import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Tables } from "../_shared/database.types.ts";
import { reopenRepeatLead } from "../_shared/lead-repeat-reopen.ts";
import { RETURNING_LEAD_TAG } from "./lead-duplicate-match.ts";
import type { LeadPayload } from "./lead-payload.ts";
import { applyTagToLead } from "./returning-lead.ts";
import { returningLeadUpdates } from "./returning-lead-updates.ts";
import { json } from "./respond.ts";

/** A lead that already exists: update it, tag it, answer duplicate: true. */
export async function updateReturningLead(
  supabase: SupabaseClient,
  existingLead: Tables<"leads">,
  payload: LeadPayload,
  sentSource: string | null,
  tenantId: string | null,
): Promise<Response> {
  const { updates, hasUpdates } = await returningLeadUpdates(
    supabase,
    tenantId,
    existingLead,
    payload,
    sentSource,
  );

  if (hasUpdates) {
    updates.updated_at = new Date().toISOString();

    const { error: updateError } = await reopenRepeatLead(
      supabase,
      existingLead,
      updates,
      { source: sentSource, campaignName: payload.campaign_name },
    );

    if (updateError) {
      console.error("❌ Error updating existing lead:", updateError);
    }
  }

  // Returning lead: tag it, plus any tag the webhook asked for
  if (tenantId) {
    const tagNames = [RETURNING_LEAD_TAG, payload.tag_name?.trim()].filter(
      (name): name is string => Boolean(name),
    );
    for (const tagName of tagNames) {
      try {
        await applyTagToLead(supabase, tenantId, existingLead.id, tagName);
      } catch (tagError) {
        console.error("⚠️ Error processing tag for existing lead:", tagError);
      }
    }
  }

  return json({
    success: true,
    lead_id: existingLead.id,
    message: hasUpdates
      ? "Existing lead updated with new information"
      : "Lead already exists, no new information",
    duplicate: true,
    updated: hasUpdates,
  });
}
