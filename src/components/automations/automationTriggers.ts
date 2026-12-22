import { Constants, type Database } from "@/integrations/supabase/types";

/** Offer creation only for triggers the database enum accepts. */
export function isAutomationTrigger(
  value: string,
): value is Database["public"]["Enums"]["automation_trigger"] {
  return Constants.public.Enums.automation_trigger.some(
    (trigger) => trigger === value,
  );
}
