// A WhatsApp line an owner keeps for one-off messages: `agent_single_sends_only`
// in its settings. The AI's tools start no list or broadcast on it, and a
// Claude's single sends stop at an hourly count, so a list sent one by one
// stops too. Broadcasts a person makes on the screen and automations go on.
import { DIRECT_SEND_ACTION } from "../direct-tools/direct-send-log.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { isRecord } from "../../_shared/is-record.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";

/** A Claude's single sends in an hour when the line's settings name no number. */
const DEFAULT_PER_HOUR = 10;

/** Why no list or broadcast may start on this line, or null. */
export async function listSendRefusal(
  db: Pick<DbClient, "from">,
  integrationId: string | null,
): Promise<string | null> {
  if (!integrationId || !(await singleSendsRule(db, integrationId))) {
    return null;
  }
  return "הקו הזה מוגדר להודעות נקודתיות בלבד, ולכן לא יוצאים ממנו רשימה או דיוור. לא לשלוח את הרשימה כהודעות בודדות ולא לנסות קו אחר. להגיד למשתמש שהשליחה לא יצאה.";
}

/**
 * Why a Claude's next single send waits, or null. The call's own log row
 * (direct-send-log.ts) is written before it runs, so the count includes it. An
 * approved send goes out: a person already looked at it.
 */
export async function singleSendRefusal(
  { supabase, tenantId, surface, approval }: ToolExecutionContext,
  integrationId: string,
): Promise<string | null> {
  if (surface !== "agent_direct" || approval.approvalId) {
    return null;
  }
  const rule = await singleSendsRule(supabase, integrationId);
  if (!rule) {
    return null;
  }

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error } = await supabase
    .from("agent_approval_queue")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("action_type", DIRECT_SEND_ACTION)
    .eq("tool_name", "send_whatsapp_via_gateway")
    .in("status", ["executing", "executed"])
    .gte("created_at", since)
    // A call that names no line leaves from the org's default one, so it counts here too.
    .or(
      `tool_input->>integrationId.eq.${integrationId},tool_input->>integrationId.is.null`,
    );
  if (error) {
    throw new Error(`agent_approval_queue count: ${error.message}`);
  }
  if ((count ?? 0) <= rule.perHour) {
    return null;
  }
  return `הקו הזה מוגדר להודעות נקודתיות בלבד, וכבר יצאו ממנו ${rule.perHour} הודעות בשעה האחרונה. ההודעה לא נשלחה. לא לנסות שוב ברצף ולא לעבור לקו אחר. להגיד למשתמש, ולהמשיך בעוד שעה אם יבקש.`;
}

/** The line's single-sends rule, or null when it has none. A failed read throws, so nothing goes out unchecked. */
async function singleSendsRule(
  db: Pick<DbClient, "from">,
  integrationId: string,
): Promise<{ perHour: number } | null> {
  const { data, error } = await db
    .from("tenant_integrations")
    .select("settings")
    // tenant-scope: the caller already checked the org may use this line, which another org can share with it.
    .eq("id", integrationId)
    .maybeSingle();
  if (error) {
    throw new Error(`tenant_integrations: ${error.message}`);
  }
  const settings = isRecord(data?.settings) ? data.settings : {};
  if (settings.agent_single_sends_only !== true) {
    return null;
  }
  const perHour = settings.agent_single_sends_per_hour;
  return {
    perHour:
      typeof perHour === "number" && perHour >= 0 ? perHour : DEFAULT_PER_HOUR,
  };
}
