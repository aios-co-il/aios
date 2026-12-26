// One row per AI call in ai_usage_log, written in the background; never breaks the caller.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

export function logAiUsage(row: {
  source: string;
  model?: string | null;
  tokens_in?: number | null;
  tokens_out?: number | null;
  cost_usd?: number | null;
  tenant_id?: string | null;
  meta?: Record<string, unknown>;
}): void {
  try {
    if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
      return;
    }
    fetch(`${SUPABASE_URL}/rest/v1/ai_usage_log`, {
      method: "POST",
      headers: {
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
    }).catch(() => {});
  } catch {
    /* never break the caller */
  }
}
