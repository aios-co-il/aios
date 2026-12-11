import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/** The service-role client; these tables have no generated types here. */
// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- no generated Database type for these tables
export type CronDb = SupabaseClient<any>;

/** An ahrefs crm_table as the cron reads it. */
export type SeoTable = {
  id: string;
  tenant_id: string | null;
  name: string;
  client_id?: string | null;
  integration_settings?: unknown;
  integration_type?: string | null;
};

/** The newest ahrefs_reports row of a client. */
export type LatestReport = { domain?: string; received_at?: string };

/** A client's name and the fields its domain can come from. */
export type ClientRow = {
  name?: string;
  website?: string | null;
  ahrefs_domain?: string | null;
};

/** What one run knows about the SEO tables and their clients. */
export type CronState = {
  supabase: CronDb;
  supabaseUrl: string;
  serviceKey: string;
  latestReportByClient: Map<string, LatestReport>;
  clientRows: Map<string, ClientRow>;
};

export const BATCH_SIZE = 4;

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A JSON answer with the function's CORS headers. */
export function jsonResponse(body: unknown, status?: number): Response {
  return new Response(JSON.stringify(body), {
    ...(status ? { status } : {}),
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** The table's integration_settings, or an empty object. */
export function tableSettings(t: SeoTable): Record<string, unknown> {
  return (t.integration_settings as Record<string, unknown>) || {};
}
