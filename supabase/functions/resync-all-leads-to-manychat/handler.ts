/**
 * resync-all-leads-to-manychat: resyncs one of the tenant's leads to ManyChat
 * per call (find or create the subscriber, set its phone_number field, tag
 * it, save its id), optionally after clearing every saved id, and answers
 * what remains so the caller can loop. Once accepted, every outcome answers
 * 200; a thrown error waits 3s first.
 */
import { resolveSyncRequest } from "./caller.ts";
import { manychatApiKey } from "./integration.ts";
import {
  conflictLeads,
  nextLead,
  remainingLeads,
  resetSubscriberIds,
} from "./lead-counts.ts";
import { getPhoneNumberFieldId } from "./manychat-api.ts";
import { corsHeaders, respond } from "./respond.ts";
import { resolveSubscriber } from "./subscriber.ts";
import { tagAndSaveLead } from "./tag-lead.ts";

/** Resolves after ms. */
function wait(ms: number): Promise<unknown> {
  return new Promise((r) => setTimeout(r, ms));
}

/** The function's request handler. */
export async function handleResync(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  let leadId: string | null = null;
  let leadName = "Unknown";
  try {
    const sync = await resolveSyncRequest(req);
    if (sync instanceof Response) {
      return sync;
    }
    const { supabase, tenantId } = sync;
    if (sync.resetFirst) {
      await resetSubscriberIds(supabase, tenantId);
    }
    const apiKey = await manychatApiKey(supabase, tenantId);
    if (apiKey instanceof Response) {
      return apiKey;
    }
    const phoneFieldId = await getPhoneNumberFieldId(
      apiKey,
      supabase,
      tenantId,
    );
    const { leads, leadsError } = await nextLead(supabase, tenantId);
    if (leadsError) {
      return respond(
        { error: "Failed to fetch leads", details: leadsError },
        500,
      );
    }
    if (!leads || leads.length === 0) {
      const remaining = await remainingLeads(supabase, tenantId);
      const conflicts = await conflictLeads(supabase, tenantId);
      return respond({
        success: true,
        message: "No leads to sync",
        processed: 0,
        failed: 0,
        remaining: remaining || 0,
        conflicts: conflicts || 0,
        results: [],
      });
    }
    const lead = leads[0];
    leadId = lead.id;
    leadName = lead.contact_name || lead.company_name || "Unknown";
    const found = await resolveSubscriber(supabase, apiKey, lead, phoneFieldId);
    if (found.subscriberId && !found.wasSkipped) {
      await tagAndSaveLead(supabase, apiKey, lead, found.subscriberId, {
        phoneFieldId,
        tagId: sync.tagId,
      });
    }
    const remaining = await remainingLeads(supabase, tenantId);
    const conflicts = await conflictLeads(supabase, tenantId);
    if ((remaining || 0) > 0 && sync.delayMs > 0) {
      await wait(sync.delayMs);
    }
    return respond({
      success: true,
      processed: 1,
      failed: found.wasSkipped ? 1 : 0,
      remaining: remaining || 0,
      conflicts: conflicts || 0,
      results: [
        {
          leadId: lead.id,
          leadName,
          success: !found.wasSkipped,
          subscriberId: found.wasSkipped ? null : found.subscriberId,
          skipped: found.wasSkipped,
          error: found.errorMessage,
        },
      ],
    });
  } catch (error) {
    console.error("Resync error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    await wait(3000);
    return respond(
      {
        success: true,
        processed: 1,
        failed: 1,
        remaining: -1,
        conflicts: 0,
        results: [
          {
            leadId,
            leadName,
            success: false,
            skipped: true,
            error: errorMessage,
          },
        ],
      },
      200,
    );
  }
}
