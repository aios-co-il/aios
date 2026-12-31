import type { Json } from "@/integrations/supabase/types";

/** Platform keys of the people a budget finding calls unknown; empty for any other finding. */
export function unknownActors(kind: string, evidence: Json): Array<string> {
  if (kind !== "budget_change" || !evidence || typeof evidence !== "object") {
    return [];
  }
  const keys = Array.isArray(evidence) ? null : evidence.unknown_actors;
  return Array.isArray(keys)
    ? keys.filter((key): key is string => typeof key === "string")
    : [];
}
