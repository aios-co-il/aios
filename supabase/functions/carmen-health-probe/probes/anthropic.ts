import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { CheckRow } from "../check-row.ts";
import { alertOnQuotaFlip } from "./quota-flip-alert.ts";

/** Anthropic Claude billed canary. */
export async function probeAnthropic(
  supabase: SupabaseClient,
  rows: Array<CheckRow>,
  aKey: string,
): Promise<void> {
  const t0 = performance.now();
  let row: CheckRow = {
    tenant_id: null,
    service: "anthropic_quota",
    status: "down",
    latency_ms: null,
    detail: "no response",
  };
  try {
    const r = await fetch("https://api.anthropic.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${aKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        messages: [{ role: "user", content: "ok" }],
        max_tokens: 1,
      }),
    });
    const body = await r.text();
    const isQuota =
      r.status === 429 || /credit balance|too low|quota/i.test(body);
    row = {
      tenant_id: null,
      service: "anthropic_quota",
      status: r.ok ? "ok" : isQuota ? "down" : "warn",
      latency_ms: Math.round(performance.now() - t0),
      detail: r.ok
        ? "קרדיט פעיל"
        : isQuota
          ? "הקרדיט ב-Claude נגמר"
          : `HTTP ${r.status}`,
    };
  } catch (e) {
    row.detail = e instanceof Error ? e.message : "canary failed";
  }
  rows.push(row);
  await alertOnQuotaFlip(
    supabase,
    "anthropic_quota",
    "anthropic",
    row,
    "הקרדיט ב-Claude נגמר — אם כרמן על Claude היא תעבור אוטומטית לספק אחר. טען ב-console.anthropic.com",
    "הקרדיט ב-Claude חזר לפעול",
  );
}
