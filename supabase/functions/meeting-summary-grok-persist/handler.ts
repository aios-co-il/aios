import { persistGrokMeetingSummaryJob } from "../_shared/meeting-summary/grok-persist.ts";
import { logMeetingSummaryGrok } from "../_shared/meeting-pipeline-log.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";

export function createGrokPersistHandler(deps: {
  isServiceCaller: (req: Request) => boolean;
  admin: () => ReturnType<typeof serviceClient>;
}) {
  return async function handle(req: Request): Promise<Response> {
    if (!deps.isServiceCaller(req)) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }
    const { job_id: jobId } = await req.json().catch(() => ({}));
    if (!jobId || typeof jobId !== "string") {
      return Response.json({ error: "job_id required" }, { status: 400 });
    }
    try {
      await persistGrokMeetingSummaryJob(deps.admin(), jobId);
      return Response.json({ ok: true, job_id: jobId });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logMeetingSummaryGrok(null, null, jobId, "persist", message, "error");
      return Response.json({ error: message }, { status: 500 });
    }
  };
}
