import type { CronContext } from "./context.ts";

/** A run's tables are those attempted this recently (a run takes ~3 minutes). */
const RUN_WINDOW_MS = 15 * 60 * 1000;
/** Fewer attempted tables than this never alert: one client's bad account is not an outage. */
const MIN_TABLES = 4;
/** One alert per tenant in this many hours. */
const THROTTLE_HOURS = 12;

type AttemptRow = {
  tenant_id: string;
  last_sync_outcome: { status?: string; error?: string } | null;
};

/**
 * After the last scheduled batch: a tenant where at least half of this run's
 * Google Ads tables (and at least MIN_TABLES) failed gets one WhatsApp to its
 * staff, at most once per THROTTLE_HOURS (integration_alerts_log). A
 * connection that stays valid but cannot read the accounts raises no
 * disconnect event, so without this the outage only shows as stale-sync
 * flags in the pulse (13.12).
 */
export async function alertMassSyncFailure(ctx: CronContext): Promise<void> {
  const since = new Date(Date.now() - RUN_WINDOW_MS).toISOString();
  const { data, error } = await ctx.supabase
    .from("crm_tables")
    .select("tenant_id, last_sync_outcome")
    .eq("integration_type", "google_ads")
    .not("campaign_active", "is", false)
    .gte("last_sync_attempt_at", since);
  if (error) {
    console.error(
      "[cron-google-ads] mass-failure check failed:",
      error.message,
    );
    return;
  }
  for (const [tenantId, rows] of Map.groupBy(
    (data ?? []) as Array<AttemptRow>,
    (row) => row.tenant_id,
  )) {
    const failed = rows.filter((row) => row.last_sync_outcome?.status !== "ok");
    if (rows.length >= MIN_TABLES && failed.length * 2 >= rows.length) {
      await notifyTenant(ctx, tenantId, failed, rows.length);
    }
  }
}

/** The tenant's WhatsApp, unless one went out within THROTTLE_HOURS. */
async function notifyTenant(
  ctx: CronContext,
  tenantId: string,
  failed: Array<AttemptRow>,
  attempted: number,
): Promise<void> {
  const throttleSince = new Date(
    Date.now() - THROTTLE_HOURS * 3600_000,
  ).toISOString();
  const { data: recent, error: recentError } = await ctx.supabase
    .from("integration_alerts_log")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("provider", "google_ads")
    .eq("alert_type", "mass_sync_failure")
    .gte("fired_at", throttleSince)
    .limit(1);
  if (recentError) {
    console.error(
      "[cron-google-ads] mass-failure throttle read failed:",
      recentError.message,
    );
    return;
  }
  if (recent?.length) {
    return;
  }
  const reasons = Array.from(
    new Set(failed.map((row) => row.last_sync_outcome?.error || "לא ידוע")),
  ).join(", ");
  const message = massFailureWhatsApp(failed.length, attempted, reasons);
  const { error: logError } = await ctx.supabase
    .from("integration_alerts_log")
    .insert({
      tenant_id: tenantId,
      provider: "google_ads",
      alert_type: "mass_sync_failure",
      reason: `${failed.length}/${attempted}: ${reasons}`,
    });
  if (logError) {
    console.error(
      "[cron-google-ads] mass-failure log insert failed:",
      logError.message,
    );
    return;
  }
  const { error: notifyError } = await ctx.supabase.rpc("claude_notify_david", {
    p_message: message,
    p_tenant: tenantId,
  });
  if (notifyError) {
    console.error(
      "[cron-google-ads] mass-failure notify failed:",
      tenantId,
      notifyError.message,
    );
  }
}

/** The WhatsApp text: how many tables failed and why. */
export function massFailureWhatsApp(
  failed: number,
  attempted: number,
  reasons: string,
): string {
  return [
    "⚠️ *סנכרון Google Ads נכשל ברוב הטבלאות*",
    `נכשלו ${failed} מתוך ${attempted} טבלאות בריצה האחרונה (${reasons}).`,
    "החיבור עצמו לא נותק, אז זה לא יופיע כהתראת ניתוק. כדאי לבדוק איזה חיבור Google Ads הטבלאות משתמשות בו.",
  ].join("\n");
}
