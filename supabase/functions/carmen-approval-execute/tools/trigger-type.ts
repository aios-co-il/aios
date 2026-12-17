import { Constants } from "../../_shared/database.types.ts";

/** Resolve only database-supported automation triggers before changing a flow. */
export function automationTrigger(value: unknown) {
  return (
    Constants.public.Enums.automation_trigger.find(
      (trigger) => trigger === String(value),
    ) ?? null
  );
}
