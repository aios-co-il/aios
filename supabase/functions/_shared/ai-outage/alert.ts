import type { DbClient } from "../supabase-clients.ts";
import { isDaytime } from "../time/daytime.ts";

const ALERT_TYPE = "no_working_ai";
const REPEAT_MS = 24 * 3600_000;

/**
 * Tells David that an org has no AI provider left: none is connected, or each one refused its
 * key or is out of credit. This is the only credit alert he gets (his rule, 2026-12-30): a
 * backup that took over is logged and not sent. Once a day per org, and at night it waits for
 * the first failure of the morning. Never throws.
 */
export async function alertNoWorkingAi(
  db: Pick<DbClient, "from" | "rpc">,
  tenantId: string,
  now: Date = new Date(),
): Promise<void> {
  if (!isDaytime(now)) {
    return;
  }
  try {
    if (await alreadyTold(db, tenantId, now)) {
      return;
    }
    const { data: org, error: orgError } = await db
      .from("tenants")
      .select("name")
      .eq("id", tenantId)
      .maybeSingle();
    if (orgError) {
      console.error("[ai-outage] org name read failed", orgError.message);
    }
    const message = `אין אף חיבור AI פעיל בארגון ${org?.name ?? tenantId}: כל הספקים לא מחוברים, או שנגמר בהם הקרדיט. צריך לחבר או לטעון ספק אחד, לא משנה איזה.`;
    // Logged first: when the log is down, a failing org must not message on every request.
    const { data: logged, error: logError } = await db
      .from("integration_alerts_log")
      .insert({
        tenant_id: tenantId,
        provider: "ai",
        alert_type: ALERT_TYPE,
        reason: message,
      })
      .select("id")
      .single();
    if (logError) {
      console.error("[ai-outage] alert log failed", logError.message);
      return;
    }
    const { error: notifyError } = await db.rpc("claude_notify_david", {
      p_message: `🚨 ${message}`,
    });
    if (notifyError) {
      console.error("[ai-outage] notify failed", notifyError.message);
      await forget(db, tenantId, logged.id);
    }
  } catch (error) {
    console.error("[ai-outage] alert failed", error);
  }
}

/** Whether this org's alert went out in the last day. An unreadable log counts as told. */
async function alreadyTold(
  db: Pick<DbClient, "from">,
  tenantId: string,
  now: Date,
): Promise<boolean> {
  const { data, error } = await db
    .from("integration_alerts_log")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("alert_type", ALERT_TYPE)
    .gte("fired_at", new Date(now.getTime() - REPEAT_MS).toISOString())
    .limit(1);
  if (error) {
    console.error("[ai-outage] alert lookup failed", error.message);
    return true;
  }
  return data.length > 0;
}

/** Removes the log row of a message that was not sent, so the next failure tries again. */
async function forget(
  db: Pick<DbClient, "from">,
  tenantId: string,
  id: string,
): Promise<void> {
  const { error } = await db
    .from("integration_alerts_log")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("id", id);
  if (error) {
    console.error("[ai-outage] alert release failed", error.message);
  }
}
