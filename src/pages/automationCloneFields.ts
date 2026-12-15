import type { Tables, TablesInsert } from "@/integrations/supabase/types";

/** Copy automation fields while leaving identity and source metadata to defaults. */
export function automationCloneFields(
  source: Tables<"automations">,
): TablesInsert<"automations"> {
  /* eslint-disable @typescript-eslint/no-unused-vars -- AIO-26: these bindings intentionally omit identity and source metadata from the clone. */
  const {
    id,
    created_at,
    updated_at,
    source_automation_id,
    source_tenant_id,
    ...fields
  } = source;
  /* eslint-enable @typescript-eslint/no-unused-vars */

  return fields;
}
