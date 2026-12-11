import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * The client's own website, the last fallback for the Search Console domain
 * when no SEO table names one.
 */
export function useClientWebsite(clientId: string): string {
  const { data: clientRow } = useQuery({
    queryKey: ["client-website", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("website")
        .eq("id", clientId)
        .maybeSingle();
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!clientId,
  });
  return clientRow?.website || "";
}
