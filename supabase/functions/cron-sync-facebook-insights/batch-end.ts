import { kickNextBatch } from "../_shared/kick-next-batch.ts";
import { type InsightsDb, SOURCE } from "./context.ts";

/**
 * Chains the next batch when tables remain; after the scheduled run's last
 * batch, refreshes the pulse snapshots from the rows just stored (no Meta
 * call, no Carmen; the WhatsApp link goes out with the 07:30 morning cron).
 */
export async function finishBatch(
  supabase: InsightsDb,
  nextOffset: number | null,
  tableIds: Array<string> | null,
): Promise<void> {
  if (nextOffset !== null && tableIds) {
    // A table_ids call never chains, so say which tables this run skipped.
    console.error(
      `[${SOURCE}] time budget spent; table_ids from offset ${nextOffset} not synced`,
    );
  }
  if (tableIds) {
    return;
  }
  if (nextOffset !== null) {
    console.log(`🔄 Triggering next batch at offset ${nextOffset}...`);
    await kickNextBatch(supabase, SOURCE, { batch_offset: nextOffset });
    return;
  }
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const pulseResponse = await fetch(
    `${supabaseUrl}/functions/v1/campaign-pulse-snapshot`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({ deliver: false, source: "post_facebook_sync" }),
    },
  );
  if (!pulseResponse.ok) {
    console.error(
      "Failed to calculate deterministic campaign pulse:",
      await pulseResponse.text(),
    );
  }
}
