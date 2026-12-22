/**
 * project-reply-watchdog runs every 2 minutes from pg_cron with the service-role key Vault
 * holds. A private WhatsApp message a Claude project took 10 minutes ago and has not answered
 * (its session is out of weekly credit, or stuck) goes to the route's Grok, whose answer comes
 * back to the same chat; the owner is told why once per outage. A late project answer still
 * arrives. PROJECT_REPLY_WATCHDOG=off stops it.
 *
 * Body: none → { taken: { [request id]: result }, cleared: number }
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  type UnansweredRequest,
  claimUnanswered,
  clearSpentWatches,
} from "./claim.ts";
import type { TakeOverResult } from "./takeover.ts";

export type WatchdogDeps = {
  /** True when the request comes from the service role (the cron). */
  isServiceCaller: (req: Request) => boolean;
  /** False when PROJECT_REPLY_WATCHDOG is "off". */
  enabled: () => boolean;
  createSupabase: () => DbClient;
  takeOver: (
    sb: DbClient,
    request: UnansweredRequest,
    alerted: Set<string>,
  ) => Promise<TakeOverResult>;
};

/** The handler, with the caller check, switch, client and take-over injected. */
export function createWatchdogHandler(deps: WatchdogDeps) {
  return async function handle(req: Request): Promise<Response> {
    if (!deps.isServiceCaller(req)) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }
    if (!deps.enabled()) {
      return Response.json({ disabled: true });
    }
    const sb = deps.createSupabase();
    const taken: Record<string, TakeOverResult | "error"> = {};
    const alerted = new Set<string>();
    for (const request of await claimUnanswered(sb)) {
      taken[request.id] = await takeOverLogged(deps, sb, request, alerted);
    }
    const cleared = await clearSpentWatches(sb);
    return Response.json({ taken, cleared });
  };
}

/** One take-over; a failure is logged, and the request stays claimed so it is not retried. */
async function takeOverLogged(
  deps: WatchdogDeps,
  sb: DbClient,
  request: UnansweredRequest,
  alerted: Set<string>,
): Promise<TakeOverResult | "error"> {
  try {
    const result = await deps.takeOver(sb, request, alerted);
    console.log("[project-reply-watchdog]", request.id, result);
    return result;
  } catch (error) {
    console.error(
      "[project-reply-watchdog] take-over failed",
      request.id,
      error instanceof Error ? error.message : String(error),
    );
    return "error";
  }
}

/** On unless PROJECT_REPLY_WATCHDOG is "off". */
export function watchdogEnabled(
  env: Record<string, string | undefined> = Deno.env.toObject(),
): boolean {
  return (env.PROJECT_REPLY_WATCHDOG ?? "").trim().toLowerCase() !== "off";
}
