/** The tenant's stored lead `custom_fields` keys, read while the columns dialog is open. */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type StoredField = {
  id: string;
  field_key: string;
};

/** Reads the ids and keys of the tenant's lead fields; none without a tenant. */
export function useStoredLeadColumns(tenantId: string | null, open: boolean) {
  const { data: existingFields = [] } = useQuery({
    queryKey: ["custom-fields", tenantId, "lead"],
    queryFn: async () => {
      if (!tenantId) {
        return [] as Array<StoredField>;
      }
      const { data, error } = await supabase
        .from("custom_fields")
        .select("id, field_key")
        .eq("tenant_id", tenantId)
        .eq("entity_type", "lead");
      if (error) {
        throw error;
      }
      return (data || []) as Array<StoredField>;
    },
    enabled: !!tenantId && open,
  });
  return existingFields;
}
