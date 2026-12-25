import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** Parsed request fields every action handler receives. */
export type GoalExecutionContext = {
  supabase: SupabaseClient;
  tenantId: string;
  userId: string | null;
  body: Record<string, unknown>;
};
