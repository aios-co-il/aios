import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SignedDoc } from "./reviewTypes";

/** The name of the lead or client the document is linked to. */
export function useLinkedName(doc: SignedDoc, linked: boolean) {
  return useQuery({
    queryKey: ["signature-linked-name", doc.lead_id, doc.client_id],
    queryFn: async () => {
      if (doc.lead_id) {
        const { data, error } = await supabase
          .from("leads")
          .select("contact_name, company_name")
          .eq("id", doc.lead_id)
          .maybeSingle();
        if (error) {
          throw error;
        }
        return data?.contact_name || data?.company_name || "ליד";
      }
      if (doc.client_id) {
        const { data, error } = await supabase
          .from("clients")
          .select("name")
          .eq("id", doc.client_id)
          .maybeSingle();
        if (error) {
          throw error;
        }
        return data?.name || "לקוח";
      }
      return null;
    },
    enabled: linked,
  });
}
