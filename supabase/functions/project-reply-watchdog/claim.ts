/** Finds and claims private WhatsApp requests a Claude project took but has not answered. */
import type { DbClient } from "../_shared/supabase-clients.ts";

/** How long a project has to answer before Grok takes the message. */
export const ANSWER_WINDOW_MS = 10 * 60_000;
/** Older requests are left alone, and their resend text is cleared. */
export const OLDEST_MS = 60 * 60_000;
/** Requests taken over, or checked, in one run, so a run stays inside the time limit. */
export const PER_RUN = 5;

/** A claimed request: where it came from and what to resend. */
export type UnansweredRequest = {
  id: string;
  tenant_id: string;
  route_id: string;
  reply_whatsapp: unknown;
  watch: unknown;
};

/** Claims up to PER_RUN overdue requests by setting fallback_at = now, oldest first. */
export async function claimUnanswered(
  sb: DbClient,
  now: number,
): Promise<Array<UnansweredRequest>> {
  const { data: due, error } = await sb
    .from("carmen_project_requests")
    .select("id, tenant_id")
    .eq("kind", "chat")
    .eq("channel", "whatsapp")
    // Parked and failed requests were already answered in the chat (hand-off.ts).
    .in("status", ["sent", "unconfirmed"])
    .is("last_reply_at", null)
    .is("fallback_at", null)
    .not("watch", "is", null)
    .lt("created_at", new Date(now - ANSWER_WINDOW_MS).toISOString())
    .gt("created_at", new Date(now - OLDEST_MS).toISOString())
    .order("created_at")
    .limit(PER_RUN);
  if (error) {
    throw new Error(`unanswered requests lookup: ${error.message}`);
  }
  const claimed: Array<UnansweredRequest> = [];
  for (const row of due ?? []) {
    const request = await claimOne(sb, row, now);
    if (request) {
      claimed.push(request);
    }
  }
  return claimed;
}

/** The fallback_at filter makes the claim a lease: a concurrent run updates no row. */
async function claimOne(
  sb: DbClient,
  row: { id: string; tenant_id: string },
  now: number,
): Promise<UnansweredRequest | null> {
  const { data, error } = await sb
    .from("carmen_project_requests")
    .update({ fallback_at: new Date(now).toISOString() })
    .eq("tenant_id", row.tenant_id)
    .eq("id", row.id)
    .is("fallback_at", null)
    .is("last_reply_at", null)
    .select("id, tenant_id, route_id, reply_whatsapp, watch")
    .maybeSingle();
  if (error) {
    throw new Error(`unanswered request claim: ${error.message}`);
  }
  return data;
}

/** Requests whose resend text is cleared in one run. */
const CLEAR_PER_RUN = 50;

/** Clears one request's resend text, so the check on Grok's answer leaves it alone. */
export async function clearWatch(
  sb: DbClient,
  request: Pick<UnansweredRequest, "id" | "tenant_id">,
): Promise<void> {
  const { error } = await sb
    .from("carmen_project_requests")
    .update({ watch: null })
    .eq("tenant_id", request.tenant_id)
    .eq("id", request.id);
  if (error) {
    throw new Error(`clear watch: ${error.message}`);
  }
}

/**
 * Clears the resend text of requests that no longer need it: answered, refused or old. One
 * that was taken over keeps it until Grok's answer is checked (grok-silence.ts), and its hour
 * starts at the take-over.
 */
export async function clearSpentWatches(
  sb: DbClient,
  now: number,
): Promise<number> {
  const oldest = new Date(now - OLDEST_MS).toISOString();
  const { data: spent, error } = await sb
    .from("carmen_project_requests")
    .select("id, tenant_id")
    .not("watch", "is", null)
    .or(
      `last_reply_at.not.is.null,status.in.(failed,parked),fallback_at.lt.${oldest},and(fallback_at.is.null,created_at.lt.${oldest})`,
    )
    .limit(CLEAR_PER_RUN);
  if (error) {
    throw new Error(`spent watches lookup: ${error.message}`);
  }
  for (const [tenantId, ids] of byTenant(spent ?? [])) {
    const { error: clearError } = await sb
      .from("carmen_project_requests")
      .update({ watch: null })
      .eq("tenant_id", tenantId)
      .in("id", ids);
    if (clearError) {
      throw new Error(`clear spent watches: ${clearError.message}`);
    }
  }
  return spent?.length ?? 0;
}

/** Request ids grouped by their org. */
function byTenant(
  rows: ReadonlyArray<{ id: string; tenant_id: string }>,
): Map<string, Array<string>> {
  const groups = new Map<string, Array<string>>();
  for (const row of rows) {
    groups.set(row.tenant_id, [...(groups.get(row.tenant_id) ?? []), row.id]);
  }
  return groups;
}
