import { z } from "zod";
import { Constants, type Database } from "@/integrations/supabase/types";

const triggerSchema = z.enum(Constants.public.Enums.automation_trigger);

/** Validate the stored discriminator without changing the form's offered trigger list. */
export function parseAutomationTrigger(value: string) {
  return triggerSchema.parse(value);
}

/** Offer creation only for triggers the database enum accepts. */
export function isAutomationTrigger(
  value: string,
): value is Database["public"]["Enums"]["automation_trigger"] {
  return Constants.public.Enums.automation_trigger.some(
    (trigger) => trigger === value,
  );
}
