export type GoogleMutation = {
  mutateOperations: Array<{
    campaignOperation?: {
      update: { resourceName: string; status: string };
      updateMask: string;
    };
    campaignBudgetOperation?: {
      update: { resourceName: string; amountMicros: string };
      updateMask: string;
    };
  }>;
};
export type GoogleActionResult = {
  campaign_id?: unknown;
  status?: string;
  daily_budget?: unknown;
};
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { type GadsAuth, gadsAuthFromIntegration } from "./gads-auth.ts";
import { thrownMessage } from "../_shared/carmen-tools/error.ts";
