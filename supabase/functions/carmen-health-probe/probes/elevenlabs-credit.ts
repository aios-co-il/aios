import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import {
  type ElevenLabsCredit,
  readElevenLabsCredit,
} from "../../_shared/carmen/voices/elevenlabs-subscription.ts";
import { DAVID_TENANT } from "../config.ts";
import { isDaytime } from "../daytime.ts";

/** Percent of the cycle's credits that is logged, highest first. */
const THRESHOLDS = [
  { percent: 95, alertType: "credit_95" },
  { percent: 80, alertType: "credit_80" },
] as const;

const UNIQUE_VIOLATION = "23505";

/**
 * Logs, once per billing cycle, that 80% and then 95% of the ElevenLabs credits are used, for the
 * intel feed. No WhatsApp: when they run out, live calls continue on OpenAI's voice.
 */
export async function checkElevenLabsCredit(
  supabase: Pick<SupabaseClient, "from">,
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
  // A unique index lets one run log this cycle's row.
  const { error } = await supabase.from("integration_alerts_log").insert({
    tenant_id: DAVID_TENANT,
    provider: "elevenlabs",
    alert_type: `${crossed.alertType}:${cycleId(credit, now)}`,
    reason: creditMessage(credit, percent),
  });
  if (error && error.code !== UNIQUE_VIOLATION) {
    console.error("[probe] elevenlabs alert log failed", error.message);
  }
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
