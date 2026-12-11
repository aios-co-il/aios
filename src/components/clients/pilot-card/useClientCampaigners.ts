import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The query key of a client's assigned campaigners (client_team rows). */
export function clientCampaignersKey(clientId: string) {
  return ["client-campaigners", clientId] as const;
}

/** A client's client_team rows with each campaigner's name. */
export function useClientCampaigners(clientId: string) {
  return useQuery({
    queryKey: clientCampaignersKey(clientId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_team")
        .select(
          "id, campaigner_id, campaigner_payment, campaigners (full_name)",
        )
        .eq("client_id", clientId);
      if (error) {
        throw error;
      }
      return data;
    },
  });
}
