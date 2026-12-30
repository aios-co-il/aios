import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { CheckRow } from "../check-row.ts";
import { logQuotaFlip } from "./quota-flip-alert.ts";

/** Google Gemini billed canary. */
export async function probeGemini(
  supabase: SupabaseClient,
  rows: Array<CheckRow>,
  gKey: string,
): Promise<void> {
  const t0 = performance.now();
  let row: CheckRow = {
    tenant_id: null,
    service: "google_quota",
    status: "down",
    latency_ms: null,
    detail: "no response",
  };
  try {
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${gKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gemini-3-flash-preview",
          messages: [{ role: "user", content: "ok" }],
          max_tokens: 1,
        }),
      },
    );
    const body = await r.text();
    const isQuota =
      r.status === 429 ||
      r.status === 402 ||
      /RESOURCE_EXHAUSTED|spending cap|quota/i.test(body);
    row = {
      tenant_id: null,
      service: "google_quota",
      status: r.ok ? "ok" : isQuota ? "down" : "warn",
      latency_ms: Math.round(performance.now() - t0),
      detail: r.ok
        ? "קרדיט פעיל"
        : isQuota
          ? "מכסת Gemini נגמרה"
          : `HTTP ${r.status}`,
    };
  } catch (e) {
    row.detail = e instanceof Error ? e.message : "canary failed";
  }
  rows.push(row);
  await logQuotaFlip(
    supabase,
    "google_quota",
    "google",
    row,
    "מכסת ההוצאה של Gemini נגמרה — אם כרמן על Gemini היא תעבור אוטומטית לספק אחר. טען ב-ai.studio/spend",
    "הקרדיט ב-Gemini חזר לפעול",
  );
}
