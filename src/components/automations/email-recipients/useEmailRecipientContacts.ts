import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface EmailRecipientContact {
  id: string;
  name: string;
  email: string;
}

/** The tenant's leads or clients that have an email, by name (500 at most). */
export function useEmailRecipientContacts(
  tenantId: string | undefined,
  entity: "lead" | "client",
) {
  return useQuery({
    queryKey: ["email-recipient-contacts", tenantId, entity],
    queryFn: async (): Promise<Array<EmailRecipientContact>> => {
      if (!tenantId) {
        return [];
      }
      const table = entity === "lead" ? "leads" : "clients";
      const nameField = entity === "lead" ? "contact_name" : "name";
      const { data, error } = await supabase
        .from(table)
        .select(`id, email, ${nameField}`)
        .eq("tenant_id", tenantId)
        .not("email", "is", null)
        .order(nameField)
        .limit(500);
      if (error) {
        throw error;
      }
      const rows = (data || []) as unknown as Array<Record<string, string>>;
      return rows.map((r) => ({
        id: r.id,
        name: r[nameField] || "ללא שם",
        email: r.email,
      }));
    },
    enabled: !!tenantId,
  });
}
