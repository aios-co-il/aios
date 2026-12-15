// The AIOS Production Supabase project. Must equal `project_id` in
// supabase/config.toml; install.test.ts fails when the two differ.
export const PRODUCTION_PROJECT_REF = "nzuaubfalileuihehlso";

/** Whether `supabaseUrl` is Production's platform address (never its custom domain). */
export function isProductionSupabaseUrl(supabaseUrl: string): boolean {
  return (
    new URL(supabaseUrl).origin ===
    `https://${PRODUCTION_PROJECT_REF}.supabase.co`
  );
}
