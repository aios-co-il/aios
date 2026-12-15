import type { Tables, TablesInsert } from "@/integrations/supabase/types";

/** Copy automation fields while leaving identity and source metadata to defaults. */
export function automationCloneFields(
  source: Tables<"automations">,
): TablesInsert<"automations"> {
  const fields: TablesInsert<"automations"> = { ...source };
  delete fields.id;
  delete fields.created_at;
  delete fields.updated_at;
  delete fields.source_automation_id;
  delete fields.source_tenant_id;
  return fields;
}
