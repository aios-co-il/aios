import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import { triggerStage } from "./enrollLeads";

/**
 * The pipeline stage the saved trigger filters on. The engine runs the saved
 * flow, not the editor's draft, so the dialog's default stage reads it too.
 */
export function useSavedTriggerStage(automationId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["automation-saved-trigger-stage", automationId],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("automation_flow_steps")
        .select("configuration")
        .eq("automation_id", automationId)
        .eq("step_type", "trigger");
      if (error) {
        throw error;
      }
      return triggerStage(
        data.map((step) => triggerConfig(step.configuration)),
      );
    },
  });
}

/** A stored trigger configuration as an object, or null when it is not one. */
function triggerConfig(stored: unknown): Record<string, unknown> | null {
  return stored && typeof stored === "object" && !Array.isArray(stored)
    ? (stored as Record<string, unknown>)
    : null;
}
