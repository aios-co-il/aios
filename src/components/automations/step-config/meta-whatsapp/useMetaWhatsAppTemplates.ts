import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { MetaTemplateRow } from "./types";

/** Approved templates of the chosen connection, loaded in template mode only. */
export function useMetaWhatsAppTemplates(
  tenantId: string | undefined,
  integrationId: string,
  sendMode: string,
) {
  return useQuery({
    queryKey: ["meta-whatsapp-templates-for-flow", tenantId, integrationId],
    enabled: Boolean(tenantId && integrationId && sendMode === "template"),
    queryFn: async (): Promise<Array<MetaTemplateRow>> => {
      const { data, error } = await supabase.functions.invoke(
        "meta-whatsapp-templates",
        {
          body: {
            action: "list",
            tenant_id: tenantId,
            integration_id: integrationId,
          },
        },
      );
      if (error) {
        throw error;
      }
      if (data?.error) {
        throw new Error(data.error);
      }
      const rows = Array.isArray(data?.templates)
        ? data.templates
        : Array.isArray(data?.data)
          ? data.data
          : [];
      return rows.filter(
        (row: MetaTemplateRow | null) =>
          String(row?.status || "").toUpperCase() === "APPROVED",
      );
    },
  });
}
