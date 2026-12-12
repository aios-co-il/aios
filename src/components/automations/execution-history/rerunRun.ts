import { supabase } from "@/integrations/supabase/client";

/** Runs the automation again with a stored run's payload. */
export function rerunRun(automationId: string, payload: unknown) {
  return supabase.functions.invoke("trigger-automation", {
    body: { automationId, payload, _rerun: true },
  });
}
