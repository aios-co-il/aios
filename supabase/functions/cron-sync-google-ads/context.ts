import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";

/** The service-role client; these tables have no generated types here. */
// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- no generated Database type for these tables
export type CronDb = SupabaseClient<any>;

/** What every step of one cron call shares. */
export type CronContext = {
  supabase: CronDb;
  supabaseUrl: string;
  serviceKey: string;
};

/** The context from the function's environment. */
export function cronContext(): CronContext {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  return {
    supabase: createClient(supabaseUrl, serviceKey),
    supabaseUrl,
    serviceKey,
  };
}

/** A Google Ads report table's integration_settings. */
export type AdsSettings = {
  data_source?: string;
  scheduled_history_from?: string;
  scheduled_synced_through?: string;
  scheduled_lookback_on?: string;
  make_scenario_id?: number | string;
  customer_id?: number | string;
  campaign_type?: string;
  make_connection_id?: number | string;
  [key: string]: unknown;
};

/** A Google Ads report table. */
export type AdsTable = {
  id: string;
  tenant_id: string;
  name: string;
  integration_settings: AdsSettings | null;
};

/** One table's line in the run's answer. */
export type TableResult = {
  table: string;
  status: string;
  [key: string]: unknown;
};

/** Resolves after `ms`. */
export function pause(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** The message of a thrown value. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
