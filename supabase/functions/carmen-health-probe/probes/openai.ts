import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { CheckRow } from "../check-row.ts";
import { timedFetch } from "../timed-fetch.ts";
import { logQuotaFlip } from "./quota-flip-alert.ts";
import { checkOpenAIBudget } from "./openai-budget.ts";

/** 3. OpenAI API reachability, then 3b. its billed credit canary and 3c. the budget guard. */
export async function probeOpenAI(
  supabase: SupabaseClient,
  rows: Array<CheckRow>,
  openaiKey: string,
): Promise<void> {
  const res = await timedFetch("https://api.openai.com/v1/models?limit=1", {
    headers: { Authorization: `Bearer ${openaiKey}` },
  });
  rows.push({
    tenant_id: null,
    service: "openai",
    status: res.status === 200 ? "ok" : res.status === null ? "down" : "warn",
    latency_ms: res.latency,
    detail:
      res.status === null ? (res.error ?? "no response") : `HTTP ${res.status}`,
  });

  // 3b. Credit canary — a minimal BILLED call. /v1/models succeeds even with
  // an empty balance, so this is the only reliable "credits are alive" signal.
  const t0 = performance.now();
  let quota: CheckRow = {
    tenant_id: null,
    service: "openai_quota",
    status: "down",
    latency_ms: null,
    detail: "no response",
  };
  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: "ok" }],
        max_tokens: 1,
      }),
    });
    const bodyText = await r.text();
    const isQuota = r.status === 429 || bodyText.includes("insufficient_quota");
    quota = {
      tenant_id: null,
      service: "openai_quota",
      status: r.ok ? "ok" : isQuota ? "down" : "warn",
      latency_ms: Math.round(performance.now() - t0),
      detail: r.ok
        ? "קרדיט פעיל"
        : isQuota
          ? "הקרדיט נגמר"
          : `HTTP ${r.status}`,
    };
  } catch (e) {
    quota.detail = e instanceof Error ? e.message : "canary failed";
  }
  rows.push(quota);

  await logQuotaFlip(
    supabase,
    "openai_quota",
    "openai",
    quota,
    "בדיקת קנרית מחויבת נכשלה — הקרדיט ב-OpenAI נגמר",
    "הקרדיט ב-OpenAI חזר לפעול",
  );
  await checkOpenAIBudget(supabase);
}
