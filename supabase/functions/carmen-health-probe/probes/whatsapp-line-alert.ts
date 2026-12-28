import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { CheckRow } from "../check-row.ts";
import { isDaytime } from "../daytime.ts";
import type { WhatsAppLine } from "./whatsapp-lines.ts";

const PROVIDER = "whatsapp_line";

/** The probe runs every 10 minutes; the run before this one is inside this window. */
const PREVIOUS_RUN_MS = 25 * 60_000;

/** The health row's text for a logged-out line; its id tells the org's lines apart. */
export function loggedOutDetail(lineId: string): string {
  return `line ${lineId} not connected: needs a new QR scan`;
}

type AlertType = "disconnected" | "reconnected";

/**
 * Tells David once when a line stays logged out and once when it is back. The
 * last logged alert is the line's known state, so nothing repeats while it does
 * not change. A line has to be down in two runs in a row, since most drops
 * reconnect within seconds. A change at night is told in the morning.
 */
export async function alertOnLineChange(
  supabase: SupabaseClient,
  line: WhatsAppLine,
  row: CheckRow,
  now: Date,
): Promise<void> {
  // `down` is also an unreachable gateway, which says nothing about the line's login.
  const loggedOut = row.detail === loggedOutDetail(line.id);
  if (!isDaytime(now) || (!loggedOut && row.status !== "ok")) {
    return;
  }
  const lastAlert = await lastLineAlert(supabase, line);
  if (lastAlert === undefined) {
    return;
  }
  if (loggedOut && lastAlert !== "disconnected") {
    if (await wasDownLastRun(supabase, row, now)) {
      await sendLineAlert(supabase, line, "disconnected");
    }
  } else if (!loggedOut && lastAlert === "disconnected") {
    await sendLineAlert(supabase, line, "reconnected");
  }
}

/** The line's last alert type, null when it has none, undefined when the read failed. */
async function lastLineAlert(
  supabase: SupabaseClient,
  line: WhatsAppLine,
): Promise<string | null | undefined> {
  const { data, error } = await supabase
    .from("integration_alerts_log")
    .select("alert_type")
    .eq("tenant_id", line.tenant_id)
    .eq("provider", PROVIDER)
    .eq("account_id", line.id)
    .order("fired_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[probe] line alert log read failed", error.message);
    return undefined;
  }
  return data?.alert_type ?? null;
}

/** Whether the run before this one stored the same finding for the line. */
async function wasDownLastRun(
  supabase: SupabaseClient,
  row: CheckRow,
  now: Date,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("service_health_checks")
    .select("id")
    .eq("tenant_id", row.tenant_id)
    .eq("service", row.service)
    .eq("detail", row.detail)
    .gte("checked_at", new Date(now.getTime() - PREVIOUS_RUN_MS).toISOString())
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[probe] line history read failed", error.message);
  }
  return Boolean(data);
}

/** Logs the change and sends it; a message the database refused is tried again next run. */
async function sendLineAlert(
  supabase: SupabaseClient,
  line: WhatsAppLine,
  alertType: AlertType,
): Promise<void> {
  const message = await lineMessage(supabase, line, alertType);
  const { data: logged, error } = await supabase
    .from("integration_alerts_log")
    .insert({
      tenant_id: line.tenant_id,
      provider: PROVIDER,
      account_id: line.id,
      alert_type: alertType,
      reason: message,
    })
    .select("id")
    .single();
  if (error) {
    console.error("[probe] line alert log failed", error.message);
    return;
  }
  const { error: notifyError } = await supabase.rpc("claude_notify_david", {
    p_message: message,
  });
  if (notifyError) {
    console.error("[probe] line alert notify failed", notifyError.message);
    const { error: releaseError } = await supabase
      .from("integration_alerts_log")
      .delete()
      .eq("tenant_id", line.tenant_id)
      .eq("id", logged.id);
    if (releaseError) {
      console.error("[probe] line alert release failed", releaseError.message);
    }
  }
}

/** The alert's text, with the line's and its org's names. */
async function lineMessage(
  supabase: SupabaseClient,
  line: WhatsAppLine,
  alertType: AlertType,
): Promise<string> {
  const { data: tenant, error } = await supabase
    .from("tenants")
    .select("name")
    .eq("id", line.tenant_id)
    .maybeSingle();
  if (error) {
    console.error("[probe] org name read failed", error.message);
  }
  const names = new Set([line.display_name, tenant?.name].filter(Boolean));
  const name = [...names].join(", ") || "ללא שם";
  return alertType === "disconnected"
    ? `🚨 קו הוואטסאפ "${name}" מנותק. הודעות לא נכנסות ולא יוצאות, וצריך לסרוק QR מחדש.`
    : `✅ קו הוואטסאפ "${name}" חזר להיות מחובר.`;
}
