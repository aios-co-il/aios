import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type AssociateMatch = {
  kind: "lead" | "client";
  id: string;
  label: string;
};

/** The tenant's leads and clients whose name contains the search term (2+ characters). */
export function useAssociateMatches(
  tenantId: string | null | undefined,
  term: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["signature-associate", tenantId, term],
    queryFn: async (): Promise<Array<AssociateMatch>> => {
      if (!tenantId) {
        return [];
      }
      const safe = term.replace(/[%_,]/g, "");
      const [leads, clients] = await Promise.all([
        supabase
          .from("leads")
          .select("id, contact_name, company_name")
          .eq("tenant_id", tenantId)
          .is("archived_at", null)
          .or(`contact_name.ilike.%${safe}%,company_name.ilike.%${safe}%`)
          .limit(6),
        supabase
          .from("clients")
          .select("id, name")
          .eq("tenant_id", tenantId)
          .ilike("name", `%${safe}%`)
          .limit(6),
      ]);
      if (leads.error) {
        throw leads.error;
      }
      if (clients.error) {
        throw clients.error;
      }
      return [
        ...(leads.data ?? []).map((lead) => ({
          kind: "lead" as const,
          id: lead.id,
          label: lead.contact_name || lead.company_name || "ליד",
        })),
        ...(clients.data ?? []).map((client) => ({
          kind: "client" as const,
          id: client.id,
          label: client.name || "לקוח",
        })),
      ];
    },
    enabled: !!tenantId && enabled && term.length >= 2,
  });
}
