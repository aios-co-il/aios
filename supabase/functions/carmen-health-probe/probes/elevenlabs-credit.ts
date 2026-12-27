import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import {
  type ElevenLabsCredit,
  readElevenLabsCredit,
} from "../../_shared/carmen/voices/elevenlabs-subscription.ts";
import { DAVID_TENANT } from "../config.ts";

/** Percent of the cycle's credits that alerts, highest first. */
const THRESHOLDS = [
  { percent: 95, alertType: "credit_95" },
  { percent: 80, alertType: "credit_80" },
] as const;

/** WhatsApp alerts go out from 07:00 to 21:00 in Israel; one that is due at night waits. */
const DAY_START_HOUR = 7;
const DAY_END_HOUR = 21;

/**
 * Warns on WhatsApp once per billing cycle at 80% and once at 95% of the ElevenLabs credits:
 * when they run out, every live call falls back to OpenAI's weaker Hebrew voice.
 */
export async function checkElevenLabsCredit(
  supabase: Pick<SupabaseClient, "from" | "rpc">,
  apiKey: string | undefined = Deno.env.get("ELEVENLABS_API_KEY")?.trim(),
  fetcher: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<void> {
  if (!apiKey || !isDaytime(now)) {
    return;
  }
  const credit = await readElevenLabsCredit(apiKey, fetcher);
  if (!credit) {
    return;
  }
  const percent = (credit.used / credit.limit) * 100;
  const crossed = THRESHOLDS.find((t) => percent >= t.percent);
  if (!crossed) {
    return;
  }
  const { data: already, error } = await supabase
    .from("integration_alerts_log")
    .select("id")
    .eq("tenant_id", DAVID_TENANT)
    .eq("provider", "elevenlabs")
    .eq("alert_type", crossed.alertType)
    .gte("fired_at", cycleStart(credit, now).toISOString())
    .limit(1);
  if (error) {
    console.error("[probe] elevenlabs alert lookup failed", error.message);
    return;
  }
  if (already?.length) {
    return;
  }
  const message = creditMessage(credit, percent);
  // Logged before it is sent: a send without a log row would repeat on every run.
  const { error: logError } = await supabase
    .from("integration_alerts_log")
    .insert({
      tenant_id: DAVID_TENANT,
      provider: "elevenlabs",
      alert_type: crossed.alertType,
      reason: message,
    });
  if (logError) {
    console.error("[probe] elevenlabs alert log failed", logError.message);
    return;
  }
  const { error: notifyError } = await supabase.rpc("claude_notify_david", {
    p_message: `⚠️ ${message}`,
  });
  if (notifyError) {
    console.error("[probe] elevenlabs notify failed", notifyError.message);
  }
}

/** Is it a time of day in Israel when a WhatsApp may go out? */
function isDaytime(now: Date): boolean {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jerusalem",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  return hour >= DAY_START_HOUR && hour < DAY_END_HOUR;
}

/** When the billing cycle began: a month before its reset, or this month's start without one. */
function cycleStart(credit: ElevenLabsCredit, now: Date): Date {
  if (!credit.resetsAt) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  }
  const start = new Date(credit.resetsAt);
  start.setUTCMonth(start.getUTCMonth() - 1);
  return start;
}

/** The alert's text. */
function creditMessage(credit: ElevenLabsCredit, percent: number): string {
  const count = (n: number) => n.toLocaleString("en-US");
  const reset = credit.resetsAt
    ? ` הקרדיט מתחדש ב-${credit.resetsAt.toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "numeric" })}.`
    : "";
  const state =
    percent >= 100
      ? "הקרדיט ב-ElevenLabs נגמר, והשיחות הקוליות עברו לקול הגיבוי."
      : `הקרדיט ב-ElevenLabs עומד להיגמר: נוצלו ${Math.floor(percent)}% (${count(credit.used)} מתוך ${count(credit.limit)}). כשייגמר, השיחות הקוליות יעברו לקול הגיבוי, שהעברית שלו חלשה יותר.`;
  return `${state}${reset}`;
}
