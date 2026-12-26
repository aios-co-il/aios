import type { DbClient } from "../_shared/supabase-clients.ts";
import { USAGE_SOURCES } from "../_shared/voice/live-correction/correct-text.ts";

// A suggestion costs a small fraction of a cent: this only stops a runaway client.
const DAILY_LIMIT = 3_000;

/** Whether the organization has suggestions left today (UTC), by its usage rows. */
export async function withinDailyLimit(
  supabase: DbClient,
  tenantId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const today = `${now.toISOString().slice(0, 10)}T00:00:00Z`;
  const { count, error } = await supabase
    .from("ai_usage_log")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("source", USAGE_SOURCES.typed)
    .gte("created_at", today);
  if (error) {
    throw new Error(`ai_usage_log count failed: ${error.message}`);
  }
  return (count ?? 0) < DAILY_LIMIT;
}
