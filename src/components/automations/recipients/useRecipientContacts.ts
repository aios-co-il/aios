import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface RecipientContact {
  id: string;
  name: string;
  phone: string;
}

/** The tenant's leads or clients that have a phone, by name (500 at most). */
export function useRecipientContacts(
  tenantId: string | undefined,
  entity: "lead" | "client",
) {
  return useQuery({
    queryKey: ["recipient-contacts", tenantId, entity],
    queryFn: async (): Promise<Array<RecipientContact>> => {
      if (!tenantId) {
        return [];
      }
      const table = entity === "lead" ? "leads" : "clients";
      const nameField = entity === "lead" ? "contact_name" : "name";
      const { data, error } = await supabase
        .from(table)
        .select(`id, phone, ${nameField}`)
        .eq("tenant_id", tenantId)
        .not("phone", "is", null)
        .order(nameField)
        .limit(500);
      if (error) {
        throw error;
      }
      const rows = (data || []) as unknown as Array<Record<string, string>>;
      return rows.map((r) => ({
        id: r.id,
        name: r[nameField] || "ללא שם",
        phone: r.phone,
      }));
    },
    enabled: !!tenantId,
  });
}
