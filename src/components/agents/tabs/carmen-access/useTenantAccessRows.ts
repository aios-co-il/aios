import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The tenant's clients, agencies, client-group links and WhatsApp identities. */
export function useTenantAccessRows(tenantId: string | null | undefined) {
  const { data: clients } = useQuery({
    queryKey: ["carmen-access-clients", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data } = await supabase
            .from("clients")
            .select("id, name, whatsapp_group_id, agency_id")
            .eq("tenant_id", tenantId)
            .order("name");
          return data || [];
        }
      : skipToken,
  });

  const { data: agencies } = useQuery({
    queryKey: ["carmen-access-agencies", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data } = await supabase
            .from("agencies")
            .select("id, name")
            .eq("tenant_id", tenantId)
            .order("name");
          return data || [];
        }
      : skipToken,
  });

  const { data: clientGroupAccess } = useQuery({
    queryKey: ["carmen-client-group-access", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data } = await supabase
            .from("carmen_client_group_access")
            .select("*")
            .eq("tenant_id", tenantId);
          return data || [];
        }
      : skipToken,
  });

  const { data: identities } = useQuery({
    queryKey: ["carmen-identities", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data } = await supabase
            .from("carmen_whatsapp_identities")
            .select(
              "id, phone, display_name, status, surfaces, dev_escalation_tier, entity_type, relationship_note",
            )
            .eq("tenant_id", tenantId)
            .order("display_name");
          return data || [];
        }
      : skipToken,
  });

  return { clients, agencies, clientGroupAccess, identities };
}
