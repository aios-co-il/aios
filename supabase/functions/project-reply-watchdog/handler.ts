/**
 * project-reply-watchdog runs every 2 minutes from pg_cron with the service-role key Vault
 * holds. A private WhatsApp message a Claude project took 10 minutes ago and has not answered
 * (its session is out of weekly credit, or stuck) goes to the route's Grok, whose answer comes
 * back to the same chat; the owner is told why once per outage. When Grok is silent for 10
 * minutes too, the chat gets a line that says so. A late project answer still arrives. A message
 * the project could not take is sent again for an hour, then its chat is told (parked.ts).
 * PROJECT_REPLY_WATCHDOG=off stops it.
 *
 * Body: none → { taken: { [request id]: result }, silent: number, cleared: number,
 *   parked: { resent: number, dropped: number } | "error" }
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  type UnansweredRequest,
  claimUnanswered,
  clearSpentWatches,
  clearWatch,
} from "./claim.ts";
import type { TakeOverResult, WatchdogRun } from "./takeover.ts";

export type WatchdogDeps = {
  /** True when the request comes from the service role (the cron). */
  isServiceCaller: (req: Request) => boolean;
  /** False when PROJECT_REPLY_WATCHDOG is "off". */
  enabled: () => boolean;
  createSupabase: () => DbClient;
  takeOver: (
    sb: DbClient,
    request: UnansweredRequest,
    run: WatchdogRun,
  ) => Promise<TakeOverResult>;
  /** Tells the chats whose message Grok took and left unanswered; returns how many. */
  reportSilence: (sb: DbClient, now: number) => Promise<number>;
  /** Sends parked messages again and drops the old ones. */
  resendParked: (
    sb: DbClient,
    now: number,
  ) => Promise<{ resent: number; dropped: number }>;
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
    const run: WatchdogRun = { now: Date.now(), alerted: new Set() };
    for (const request of await claimUnanswered(sb, run.now)) {
      taken[request.id] = await takeOverLogged(deps, sb, request, run);
    }
    const silent = await deps.reportSilence(sb, run.now);
    const cleared = await clearSpentWatches(sb, run.now);
    // Last: a send waits for the worker, and the steps above must not wait for it.
    const parked = await deps
      .resendParked(sb, run.now)
      .catch((error: unknown) => {
        console.error("[project-reply-watchdog] parked messages failed", error);
        return "error" as const;
      });
    return Response.json({ taken, silent, cleared, parked });
  };
}

/**
 * One take-over; a failure is logged, and the request stays claimed so it is not retried. Only
 * a request Grok may still answer keeps its text, for reportSilence.
 */
async function takeOverLogged(
  deps: WatchdogDeps,
  sb: DbClient,
  request: UnansweredRequest,
  run: WatchdogRun,
): Promise<TakeOverResult | "error"> {
  try {
    const result = await deps.takeOver(sb, request, run);
    console.log("[project-reply-watchdog]", request.id, result);
    if (result !== "grok") {
      await clearWatch(sb, request);
    }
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
