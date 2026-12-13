/**
 * bulk-sync-leads-to-manychat: syncs one of the tenant's leads to ManyChat
 * per call (find or create the subscriber, tag it, save its id) and answers
 * what remains, so the caller can loop. Every outcome answers 200 once the
 * request is accepted; a thrown error waits 3s before answering.
 */
import { resolveSyncRequest } from "./caller.ts";
import { manychatApiKey } from "./integration.ts";
import { conflictLeads, nextLead, remainingLeads } from "./lead-counts.ts";
import { corsHeaders, respond } from "./respond.ts";
import { resolveSubscriber } from "./subscriber.ts";
import { tagAndSaveLead } from "./tag-lead.ts";

/** Resolves after ms. */
function wait(ms: number): Promise<unknown> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** The function's request handler. */
export async function handleBulkSync(req: Request): Promise<Response> {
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
    const apiKey = await manychatApiKey(supabase, tenantId);
    if (apiKey instanceof Response) {
      return apiKey;
    }
    const { leads, leadsError } = await nextLead(supabase, tenantId);
    if (leadsError) {
      return respond(
        { error: "Failed to fetch leads", details: leadsError },
        500,
      );
    }
    if (!leads || leads.length === 0) {
      const remaining = await remainingLeads(supabase, tenantId);
      return respond({
        success: true,
        message: "No leads to sync",
        processed: 0,
        failed: 0,
        remaining: remaining || 0,
        results: [],
      });
    }
    const lead = leads[0];
    leadId = lead.id;
    leadName = lead.contact_name || lead.company_name || "Unknown";
    const found = await resolveSubscriber(supabase, apiKey, lead);
    if (found.subscriberId && !found.wasSkipped) {
      await tagAndSaveLead(
        supabase,
        apiKey,
        lead.id,
        found.subscriberId,
        sync.tagId,
      );
    }
    const remaining = await remainingLeads(supabase, tenantId);
    const conflicts = await conflictLeads(supabase, tenantId);
    // Throttle the next call for ManyChat's rate limits, only when work is left.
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
          wasExisting: found.wasExisting,
          skipped: found.wasSkipped,
          error: found.errorMessage,
        },
      ],
    });
  } catch (error) {
    console.error("Bulk sync error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    // A short wait on errors so the loop does not hammer ManyChat.
    await wait(3000);
    // Always 200, so the sync loop continues.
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
