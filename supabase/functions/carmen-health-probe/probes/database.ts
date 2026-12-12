import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { CheckRow } from "../check-row.ts";

/** 1. Database round-trip. */
export async function probeDatabase(
  supabase: SupabaseClient,
  rows: Array<CheckRow>,
): Promise<void> {
  const t0 = performance.now();
  const { error } = await supabase.from("tenants").select("id").limit(1);
  const latency = Math.round(performance.now() - t0);
  rows.push({
    tenant_id: null,
    service: "db",
    status: error ? "down" : latency > 1500 ? "warn" : "ok",
    latency_ms: latency,
    detail: error ? error.message : "Supabase Postgres",
  });
}
