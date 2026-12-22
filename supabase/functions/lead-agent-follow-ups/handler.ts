/**
 * lead-agent-follow-ups runs every 10 minutes from pg_cron with the service-role key Vault holds.
 * For each org with an active sales agent it sends the timed messages the org wrote: a follow-up an
 * hour, a day and three days after a first message nobody answered, and a reminder the day before a
 * meeting. While the org asks to approve sends, they wait in its approval queue. Nothing goes out
 * at night or on Shabbat (isSendingHour).
 *
 * Body: none → { orgs: { [tenant id]: { reminders, followUps, failed } | "error" } }, or { quiet: true }
 */
import { TENANT_LEADS_SCOPE } from "../_shared/carmen-config.ts";
import { isSendingHour } from "../_shared/lead-agent/schedule.ts";
import {
  sendTimedMessages,
  type TimedResult,
} from "../_shared/lead-agent/timed-messages.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

export type FollowUpsDeps = {
  /** True when the request comes from the service role (the cron). */
  isServiceCaller: (req: Request) => boolean;
  createSupabase: () => DbClient;
  fetchImpl: typeof fetch;
  now: () => number;
};

/** The handler, with the caller check, client, network and clock injected. */
export function createFollowUpsHandler(deps: FollowUpsDeps) {
  return async function handle(req: Request): Promise<Response> {
    if (!deps.isServiceCaller(req)) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }
    if (!isSendingHour(deps.now())) {
      return Response.json({ quiet: true });
    }
    const db = deps.createSupabase();
    const orgs: Record<string, TimedResult | "error"> = {};
    for (const tenantId of await orgsWithSalesAgent(db)) {
      // Read again: earlier orgs' sends may have carried the run past the last sending hour.
      const now = deps.now();
      if (!isSendingHour(now)) {
        break;
      }
      orgs[tenantId] = await runLogged(db, tenantId, now, deps.fetchImpl);
    }
    return Response.json({ orgs });
  };
}

/** One org's run; a failure is logged and does not stop the other orgs. */
async function runLogged(
  db: DbClient,
  tenantId: string,
  now: number,
  fetchImpl: typeof fetch,
): Promise<TimedResult | "error"> {
  try {
    return await sendTimedMessages(db, tenantId, now, fetchImpl);
  } catch (error) {
    console.error(
      "[lead-agent-follow-ups] org failed",
      tenantId,
      error instanceof Error ? error.message : String(error),
    );
    return "error";
  }
}

/** The orgs that have a sales-agent automation, active or not. */
async function orgsWithSalesAgent(db: DbClient): Promise<Array<string>> {
  // tenant-scope: the cron serves every org; each one's messages then read and write by its own id.
  const { data, error } = await db
    .from("automation_flow_steps")
    .select("tenant_id")
    .eq("step_type", "trigger")
    .eq("action_type", "carmen_whatsapp_session")
    .eq("configuration->>carmen_scope_mode", TENANT_LEADS_SCOPE);
  if (error) {
    throw new Error(`lead-agent-follow-ups: orgs: ${error.message}`);
  }
  return [...new Set(data.flatMap((row) => row.tenant_id ?? []))];
}
