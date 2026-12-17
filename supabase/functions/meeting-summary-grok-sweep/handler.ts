import { runMeetingSummaryGrokFallback } from "../_shared/meeting-summary/grok-fallback.ts";
import { logMeetingSummaryGrok } from "../_shared/meeting-pipeline-log.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";

export function createGrokSweepHandler(deps: {
  isServiceCaller: (req: Request) => boolean;
  admin: () => ReturnType<typeof serviceClient>;
  waitUntil: (work: Promise<unknown>) => void;
}) {
  return async function handle(req: Request): Promise<Response> {
    if (!deps.isServiceCaller(req)) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }
    const admin = deps.admin();
    const { data: job, error } = await admin.rpc(
      "claim_meeting_summary_grok_fallback",
    );
    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }
    if (!job?.id) {
      return Response.json({ claimed: null });
    }
    deps.waitUntil(
      runMeetingSummaryGrokFallback(admin, job).catch((err) => {
        const message = err instanceof Error ? err.message : String(err);
        logMeetingSummaryGrok(
          job.tenant_id,
          job.recording_id,
          job.id,
          "fallback",
          message,
          "error",
        );
      }),
    );
    return Response.json({ claimed: job.id });
  };
}
