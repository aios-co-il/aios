import { type CronContext, errorMessage } from "../context.ts";

/** How one sync-google-ads-data call ended. */
export type SyncAttempt = {
  ok: boolean;
  rateLimited: boolean;
  reason?: string;
};

/** One sync-google-ads-data call as the internal cron; never throws. */
export async function postSync(
  ctx: CronContext,
  body: Record<string, unknown>,
): Promise<SyncAttempt> {
  try {
    const res = await fetch(
      `${ctx.supabaseUrl}/functions/v1/sync-google-ads-data`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ctx.serviceKey}`,
          "x-internal-cron": "true",
        },
        body: JSON.stringify(body),
      },
    );
    const txt = await res.text();
    if (res.ok) {
      return { ok: true, rateLimited: false };
    }
    return {
      ok: false,
      rateLimited: res.status === 429 || /rate limit/i.test(txt),
      reason: `HTTP ${res.status}: ${txt.slice(0, 200)}`,
    };
  } catch (err) {
    return { ok: false, rateLimited: false, reason: errorMessage(err) };
  }
}
