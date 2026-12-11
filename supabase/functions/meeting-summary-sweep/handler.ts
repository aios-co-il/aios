/**
 * meeting-summary-sweep (aios#1769) runs every 10 minutes from pg_cron with the service-role
 * key. It takes the oldest meeting-summary request the summary thread left unanswered for 30
 * minutes, claims it by setting fallback_at, and writes that summary with the platform model in
 * the background. One request per run keeps each run inside the function's time limit.
 *
 * Body: none → { claimed: request id | null }
 */
import { bearerToken } from "../_shared/automation-run-auth.ts";
import { isServiceKey } from "../_shared/timing-safe-equal.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { type OverdueRequest, claimOverdueRequest } from "./claim.ts";

export type SummarySweepDeps = {
  serviceRoleKey: string | null;
  createSupabase: () => DbClient;
  /** Writes and saves the summary of a claimed request. */
  writeSummary: (sb: DbClient, request: OverdueRequest) => Promise<void>;
  waitUntil: (work: Promise<unknown>) => void;
};

/** The handler, with the secret, client and summary writer injected. */
export function createSummarySweepHandler(deps: SummarySweepDeps) {
  return async function handle(req: Request): Promise<Response> {
    const token = bearerToken(req.headers.get("authorization"));
    if (!token || !isServiceKey(token, (deps.serviceRoleKey ?? "").trim())) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }

    const sb = deps.createSupabase();
    const request = await claimOverdueRequest(sb);
    if (request) {
      deps.waitUntil(writeInBackground(deps, sb, request));
    }
    return Response.json({ claimed: request?.id ?? null });
  };
}

/** Writes the summary; a failure is logged, and the request stays claimed so it is not retried forever. */
async function writeInBackground(
  deps: SummarySweepDeps,
  sb: DbClient,
  request: OverdueRequest,
): Promise<void> {
  try {
    await deps.writeSummary(sb, request);
    console.log("[meeting-summary-sweep] fallback summary saved", request.id);
  } catch (error) {
    console.error(
      "[meeting-summary-sweep] fallback summary failed",
      request.id,
      error instanceof Error ? error.message : String(error),
    );
  }
}
