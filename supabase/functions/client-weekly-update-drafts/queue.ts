/**
 * Puts a weekly update in agent_approval_queue as an agent_direct_tool
 * send_message row to the client's group. On approval carmen-approval-execute
 * hands it to run-ai-agent, which sends it through claude_send_as_david (rate
 * limit, duplicate window, log). Nothing is sent before a person approves.
 */
import type { Json } from "../_shared/database.types.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

type Db = Pick<DbClient, "from">;

/** The draft row is open this long; an unapproved week's update is not sent late. */
const DRAFT_TTL_MS = 48 * 60 * 60 * 1000;

/** context.source of every weekly draft row. */
export const WEEKLY_DRAFT_SOURCE = "client_weekly_update";

export type WeeklyDraft = {
  tenantId: string;
  agentId: string | null;
  clientId: string;
  clientName: string;
  groupId: string;
  groupName: string;
  /** The Israel date of the week's Sunday (YYYY-MM-DD). */
  week: string;
  text: string;
};

/** The id of this client's draft row for the week, if one was queued already. */
export async function findWeeklyDraft(
  db: Db,
  draft: Pick<WeeklyDraft, "tenantId" | "clientId" | "week">,
): Promise<string | null> {
  const { data, error } = await db
    .from("agent_approval_queue")
    .select("id")
    .eq("tenant_id", draft.tenantId)
    .eq("tool_name", "send_message")
    .contains("context", {
      source: WEEKLY_DRAFT_SOURCE,
      client_id: draft.clientId,
      week: draft.week,
    })
    .limit(1);
  // A failed lookup must not read as "none queued" and queue a second draft.
  if (error) {
    throw new Error(`weekly draft lookup failed: ${error.message}`);
  }
  return data?.[0]?.id ?? null;
}

/** Inserts the pending row and returns its id. */
export async function queueWeeklyDraft(
  db: Db,
  draft: WeeklyDraft,
  now: Date,
): Promise<string> {
  const { data, error } = await db
    .from("agent_approval_queue")
    .insert({
      tenant_id: draft.tenantId,
      agent_id: draft.agentId,
      requested_by: null,
      action_type: "agent_direct_tool",
      title: `עדכון שבועי ללקוח ${draft.clientName}`,
      description: `לשליחה לקבוצה "${draft.groupName}":\n${draft.text}`,
      tool_name: "send_message",
      tool_input: {
        contact_type: "group",
        contact_id: draft.groupId,
        message_text: draft.text,
      } as Json,
      context: {
        source: WEEKLY_DRAFT_SOURCE,
        client_id: draft.clientId,
        client_name: draft.clientName,
        week: draft.week,
      } as Json,
      status: "pending",
      expires_at: new Date(now.getTime() + DRAFT_TTL_MS).toISOString(),
    })
    .select("id")
    .single();
  if (error) {
    throw new Error(`weekly draft insert failed: ${error.message}`);
  }
  return data.id;
}

/** The Israel date of the Sunday that starts `now`'s week (YYYY-MM-DD). */
export function weekKey(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(now);
  function get(type: string): string {
    return parts.find((p) => p.type === type)?.value ?? "";
  }
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    get("weekday"),
  );
  const local = Date.UTC(
    Number(get("year")),
    Number(get("month")) - 1,
    Number(get("day")),
  );
  return new Date(local - Math.max(days, 0) * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}
