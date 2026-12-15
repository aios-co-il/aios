import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.75.0";

export const SOURCE = "cron-sync-facebook-insights";

/** The service-role client; these tables have no generated types here. */
// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- no generated Database type for these tables
export type InsightsDb = SupabaseClient<any>;

/** The service-role client from the function's environment. */
export function insightsDb(): InsightsDb {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
}

/** A Facebook Insights report table's integration_settings. */
export type InsightsSettings = Record<string, unknown>;

/** A Facebook Insights report table. */
export type InsightsTable = {
  id: string;
  tenant_id: string;
  name: string;
  integration_settings: InsightsSettings | null;
};

/** The run's tally, returned to the caller. */
export type BatchResults = {
  total: number;
  batch_offset: number;
  batch_size: number;
  has_more: boolean;
  synced: number;
  failed: number;
  errors: Array<string>;
};

/** A setting when it is a string, else null. */
export function stringSetting(
  settings: InsightsSettings,
  key: string,
): string | null {
  const value = settings[key];
  return typeof value === "string" ? value : null;
}

/** The message of a thrown value. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
