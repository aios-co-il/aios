import { supabase } from "@/integrations/supabase/client";

/**
 * Client for seo_monthly_updates / seo_monthly_shares. These reads were
 * untyped before the split (rows carry JSON work and snapshots), so they
 * stay untyped here.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- same untyped access as before the split
export const seoMonthlyDb = supabase as any;
