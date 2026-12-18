import { applyMeetingDetailsFromSummary } from "../meeting-details/apply.ts";
import { tenantSummaryKey } from "../meeting-summary-openrouter.ts";

/**
 * Names the meeting from the saved summary, and assigns its client only when
 * `assignClient` says the recording was unrecognized. A failure is logged and
 * never fails the summary, which is already saved.
 */
export async function nameMeetingFromSummary(
  // deno-lint-ignore no-explicit-any
  admin: any,
  opts: {
    tenantId: string;
    recordingId: string;
    summary: string;
    assignClient: boolean;
  },
): Promise<void> {
  const { tenantId, recordingId, summary, assignClient } = opts;
  try {
    const outcome = await applyMeetingDetailsFromSummary(admin, {
      tenantId,
      recordingId,
      summary,
      policy: { assignClient, renameMeeting: true },
      keys: { openRouterKey: await tenantSummaryKey(admin, tenantId) },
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
