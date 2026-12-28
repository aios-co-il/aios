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

const UNIQUE_VIOLATION = "23505";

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
  const message = creditMessage(credit, percent);
  // The row is the claim on this cycle's alert: a unique index lets one run insert it.
  const { data: claim, error } = await supabase
    .from("integration_alerts_log")
    .insert({
      tenant_id: DAVID_TENANT,
      provider: "elevenlabs",
      alert_type: `${crossed.alertType}:${cycleId(credit, now)}`,
      reason: message,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code !== UNIQUE_VIOLATION) {
      console.error("[probe] elevenlabs alert log failed", error.message);
    }
    return;
  }
  const { error: notifyError } = await supabase.rpc("claude_notify_david", {
    p_message: `⚠️ ${message}`,
  });
  if (notifyError) {
    console.error("[probe] elevenlabs notify failed", notifyError.message);
    await releaseClaim(supabase, claim.id, notifyError.code);
  }
}

/** Lets the next run try again, only when the database refused the message, so none was queued. */
async function releaseClaim(
  supabase: Pick<SupabaseClient, "from">,
  id: string,
  code: string | undefined,
): Promise<void> {
  if (!code) {
    return;
  }
  const { error } = await supabase
    .from("integration_alerts_log")
    .delete()
    .eq("tenant_id", DAVID_TENANT)
    .eq("id", id);
  if (error) {
    console.error("[probe] elevenlabs alert release failed", error.message);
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

/** Names the billing cycle: the day it resets, or this month when the account gives none. */
function cycleId(credit: ElevenLabsCredit, now: Date): string {
  return (
    credit.resetsAt?.toISOString().slice(0, 10) ?? now.toISOString().slice(0, 7)
  );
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
