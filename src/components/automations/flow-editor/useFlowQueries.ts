import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SavedStep } from "./savedFlow";

/** The automation row; no tenant filter, so shared mirrors from other tenants load too. */
export function useAutomationRow(
  automationId: string | undefined,
  tenantId: string | null | undefined,
) {
  return useQuery({
    queryKey: ["automation", automationId],
    queryFn: async () => {
      if (!automationId || !tenantId) {
        return null;
      }
      // No tenant filter — automations from other tenants may be visible as shared mirrors
      const { data, error } = await supabase
        .from("automations")
        .select("*")
        .eq("id", automationId)
        .single();
      if (error) {
        throw error;
      }
      return data;
    },
    // Same as Automations list: TenantProvider already serializes sync. Gating on
    // isActiveTenantSynced here leaves the editor stuck on a spinner / false 404
    // when effectiveTenantId is available before the internal sync flag flips.
    enabled: !!automationId && !!tenantId,
  });
}

/** The automation's saved flow steps, in sort order. */
export function useSavedSteps(
  automationId: string | undefined,
  tenantId: string | null | undefined,
) {
  return useQuery({
    queryKey: ["automation-flow-steps", automationId],
    queryFn: async () => {
      if (!automationId || !tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("automation_flow_steps")
        .select("*")
        .eq("automation_id", automationId)
        .order("sort_order", { ascending: true });
      if (error) {
        throw error;
      }
      return data as Array<SavedStep>;
    },
    enabled: !!automationId && !!tenantId,
  });
}
