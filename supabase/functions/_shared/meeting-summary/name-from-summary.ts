import { applyMeetingDetailsFromSummary } from "../meeting-details/apply.ts";
import type { DbClient } from "../supabase-clients.ts";
import { tenantSummaryKey } from "../meeting-summary-openrouter.ts";

/**
 * Names the meeting from its first summary (`renameMeeting`), and assigns its
 * client only when `assignClient` says the recording was unrecognized. With
 * neither there is nothing to write, so the model is not called. A failure is
 * logged and never fails the summary, which is already saved.
 */
export async function nameMeetingFromSummary(
  // deno-lint-ignore no-explicit-any
  admin: any,
  opts: {
    tenantId: string;
    recordingId: string;
    summary: string;
    assignClient: boolean;
    guessedCampaignerIds?: Array<string>;
    renameMeeting: boolean;
  },
): Promise<void> {
  const { tenantId, recordingId, summary, assignClient, renameMeeting } = opts;
  if (!assignClient && !renameMeeting) {
    return;
  }

  try {
    const outcome = await applyMeetingDetailsFromSummary(admin, {
      tenantId,
      recordingId,
      summary,
      policy: {
        assignClient,
        renameMeeting,
        guessedCampaignerIds: opts.guessedCampaignerIds,
      },
      keys: {
        openRouterKey: await tenantSummaryKey(admin, tenantId),
        tenantId,
      },
    });
    console.log("[meeting-summary] meeting details", recordingId, outcome);
  } catch (err) {
    console.error(
      "[meeting-summary] meeting details failed",
      recordingId,
      err instanceof Error ? err.message : err,
    );
  }
}

/**
 * True when the recording has no summary yet. A re-summary keeps the meeting's
 * name, and so does a failed read: a kept name can be edited, a replaced one is lost.
 */
export async function isFirstSummary(
  admin: Pick<DbClient, "from">,
  tenantId: string,
  recordingId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("zoom_recordings")
    .select("summary_generated_at")
    .eq("tenant_id", tenantId)
    .eq("id", recordingId)
    .maybeSingle();
  if (error) {
    console.error("[meeting-summary] previous summary lookup failed", {
      tenantId,
      recordingId,
      error: error.message,
    });
    return false;
  }
  return !!data && !data.summary_generated_at;
}
