// OpenAI credit-out detection and the WhatsApp alert to David.
// Shared by the health-probe canary and live calls (Whisper), which both log
// `openai` / `quota_out` in integration_alerts_log; that row de-duplicates the
// alert so a burst of failed calls sends one WhatsApp per throttle window.
import { DAVID_TENANT } from "../recall-credit-alert.ts";

export const OPENAI_QUOTA_OUT_WHATSAPP =
  "🚨 הקרדיט ב-OpenAI נגמר! הקול, התמלול והצ׳אט של כרמן מושבתים עד טעינה: platform.openai.com/settings/organization/billing";

const THROTTLE_HOURS = 6;

/** True when an OpenAI error response means the account ran out of credit. */
export function isOpenAIQuotaError(status: number, body: string): boolean {
  if (status !== 429 && status !== 402) {
    return false;
  }
  return /insufficient_quota|billing_hard_limit|exceeded your current quota/i.test(
    body,
  );
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Logs `quota_out` and WhatsApps David, unless an alert already fired within
 * the throttle window. Returns true when it sent. Never throws.
 */
export async function notifyOpenAIQuotaOut(opts: {
  supabaseUrl: string;
  serviceRoleKey: string;
  reason: string;
  fetchImpl?: FetchLike;
  now?: Date;
}): Promise<boolean> {
  const doFetch = opts.fetchImpl ?? fetch;
  const headers = {
    apikey: opts.serviceRoleKey,
    Authorization: `Bearer ${opts.serviceRoleKey}`,
    "Content-Type": "application/json",
  };
  const rest = `${opts.supabaseUrl}/rest/v1`;
  try {
    const since = new Date(
      (opts.now ?? new Date()).getTime() - THROTTLE_HOURS * 3600_000,
    ).toISOString();
    const recent = await doFetch(
      `${rest}/integration_alerts_log?provider=eq.openai&alert_type=eq.quota_out` +
        `&fired_at=gte.${encodeURIComponent(since)}&select=id&limit=1`,
      { headers },
    );
    if (!recent.ok) {
      console.error("[openai-quota] alert lookup failed", {
        status: recent.status,
      });
      return false;
    }
    // Select-then-insert: a rare race may send two alerts, which beats a
    // unique index that would also block the canary's own quota_out rows.
    const rows = await recent.json();
    if (Array.isArray(rows) && rows.length > 0) {
      return false;
    }
    const logged = await doFetch(`${rest}/integration_alerts_log`, {
      method: "POST",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({
        tenant_id: DAVID_TENANT,
        provider: "openai",
        alert_type: "quota_out",
        reason: opts.reason,
      }),
    });
    if (!logged.ok) {
      console.error("[openai-quota] alert log insert failed", {
        status: logged.status,
      });
      return false;
    }
    const sent = await doFetch(`${rest}/rpc/claude_notify_david`, {
      method: "POST",
      headers,
      body: JSON.stringify({ p_message: OPENAI_QUOTA_OUT_WHATSAPP }),
    });
    if (!sent.ok) {
      console.error("[openai-quota] WhatsApp notify failed", {
        status: sent.status,
      });
      return false;
    }
    return true;
  } catch (e) {
    console.error("[openai-quota] alert failed", e);
    return false;
  }
}
