import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { LinkedTable } from "./seoTableLinks";

/** One key of the SEO table's integration_settings to save. */
export interface SeoLink {
  key: string;
  value: string;
}

/**
 * Saves one link (GA/GSC table, GSC account, site or language) into the SEO
 * table's integration_settings, keeping its other keys.
 */
export function useSeoLinkSave(seoTable: LinkedTable | null, clientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: SeoLink) => {
      if (!seoTable?.id) {
        return;
      }
      const currentSettings = (seoTable.integration_settings || {}) as {
        [key: string]: Json | undefined;
      };
      const { error } = await supabase
        .from("crm_tables")
        .update({ integration_settings: { ...currentSettings, [key]: value } })
        .eq("id", seoTable.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seo-scope", clientId] });
      toast.success("החיבור נשמר");
    },
  });
}
