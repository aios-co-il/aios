import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The tenant's clients a flow-only lead webhook can route to; loads only for that trigger. */
export function useWebhookClients(
  tenantId: string | undefined,
  actionType: string | undefined,
) {
  const { data: webhookClients = [] } = useQuery({
    queryKey: ["clients-for-flow-only-webhook", tenantId],
    enabled: Boolean(tenantId && actionType === "inbound_webhook_lead"),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id,name,contact_name,phone")
        .eq("tenant_id", tenantId!)
        .order("name");
      if (error) {
        throw error;
      }
      return data ?? [];
    },
  });
  return webhookClients;
}
