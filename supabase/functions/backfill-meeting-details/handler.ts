// Names old meetings and assigns their clients from their saved summaries
// (AIO-563). Only default names are replaced; the response counts the rest as
// `kept` (AIO-589). Defaults to dry_run=true; pass dry_run=false to write.
// Callers: the service role, a super admin, or the tenant's owner.
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { applyMeetingDetailsFromSummary } from "../_shared/meeting-details/apply.ts";
import { tenantSummaryKey } from "../_shared/meeting-summary-openrouter.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { backfillMeetings } from "./backfill.ts";
import { callerMayRun } from "./caller.ts";
import { summarizedMeetings } from "./meetings.ts";
import { parseParams } from "./params.ts";

/** Runs one page of the meeting-details backfill for a tenant. */
export async function handleBackfillMeetingDetails(
  req: Request,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const body = await req.json().catch(() => ({}));
    const params = parseParams(body);
    if (!params) {
      return json({ error: "tenant_id is required" }, 400);
    }
    const authorized = await callerMayRun(req, params.tenantId);
    if (!authorized) {
      return json({ error: "Forbidden" }, 403);
    }

    const admin = serviceClient();
    const { recordings, rowCount } = await summarizedMeetings(admin, params);
    const keys = {
      openRouterKey: await tenantSummaryKey(admin, params.tenantId),
      tenantId: params.tenantId,
    };
    const { results, kept } = await backfillMeetings(
      recordings,
      (meeting, policy) =>
        applyMeetingDetailsFromSummary(admin, {
          tenantId: params.tenantId,
          recordingId: meeting.id,
          summary: meeting.summary_md,
          keys,
          policy,
          dryRun: params.dryRun,
        }),
    );
    return json({
      dry_run: params.dryRun,
      processed: results.length,
      kept,
      next_offset: params.offset + rowCount,
      results,
    });
  } catch (err) {
    console.error("[backfill-meeting-details] error", err);
    return json({ error: "Internal error" }, 500);
  }
}
