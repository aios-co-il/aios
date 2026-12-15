import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import { triggerStage } from "./enrollLeads";

/**
 * Reads the pipeline stage the saved trigger filters on, fresh on every call.
 * The engine runs the saved flow, not the editor's draft, and the trigger may
 * have been saved since the dialog last opened, so no cached value is used.
 */
export function useSavedTriggerStage(automationId: string) {
  const queryClient = useQueryClient();

  return () =>
    queryClient.fetchQuery({
      queryKey: ["automation-saved-trigger-stage", automationId],
      staleTime: 0,
      queryFn: () => readSavedTriggerStage(automationId),
    });
}

/** The stage of the saved trigger steps, or null when none filters on one. */
async function readSavedTriggerStage(
  automationId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("automation_flow_steps")
    .select("configuration")
    .eq("automation_id", automationId)
    .eq("step_type", "trigger");
  if (error) {
    throw error;
  }
  return triggerStage(data.map((step) => triggerConfig(step.configuration)));
}

/** A stored trigger configuration as an object, or null when it is not one. */
function triggerConfig(stored: unknown): Record<string, unknown> | null {
  return stored && typeof stored === "object" && !Array.isArray(stored)
    ? (stored as Record<string, unknown>)
    : null;
}
