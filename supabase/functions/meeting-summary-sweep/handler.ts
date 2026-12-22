/**
 * meeting-summary-sweep (aios#1769) runs every 10 minutes from pg_cron with the service-role
 * key Vault holds. It takes the oldest meeting-summary request the summary thread left unanswered for 30
 * minutes, claims it by setting fallback_at, and marks its recording as still waiting. It never
 * writes the summary itself: the thread's late answer is saved whenever it arrives.
 *
 * Body: none → { claimed: request id | null }
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { type OverdueRequest, claimOverdueRequest } from "./claim.ts";

export type SummarySweepDeps = {
  /** True when the request comes from the service role (the cron). */
  isServiceCaller: (req: Request) => boolean;
  createSupabase: () => DbClient;
  /** Marks a claimed request's recording as unanswered. */
  markUnanswered: (sb: DbClient, request: OverdueRequest) => Promise<void>;
  waitUntil: (work: Promise<unknown>) => void;
};

/** The handler, with the secret, client and marking injected. */
export function createSummarySweepHandler(deps: SummarySweepDeps) {
  return async function handle(req: Request): Promise<Response> {
    if (!deps.isServiceCaller(req)) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }

    const sb = deps.createSupabase();
    const request = await claimOverdueRequest(sb);
    if (request) {
      deps.waitUntil(markInBackground(deps, sb, request));
    }
    return Response.json({ claimed: request?.id ?? null });
  };
}

/** Marks the recording; a failure is logged, and the request stays claimed so it is not retried forever. */
async function markInBackground(
  deps: SummarySweepDeps,
  sb: DbClient,
  request: OverdueRequest,
): Promise<void> {
  try {
    await deps.markUnanswered(sb, request);
    console.log(
      "[meeting-summary-sweep] summary thread has not answered",
      request.id,
    );
  } catch (error) {
    console.error(
      "[meeting-summary-sweep] marking the recording failed",
      request.id,
      error instanceof Error ? error.message : String(error),
    );
  }
}
