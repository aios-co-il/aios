import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  loadShareableResourcesForClient,
  quickShareSelectionFromResources,
} from "@/lib/createOrgSharing";
import type { OrgCreatedResult } from "@/components/clients/CreateOrgForClientResult";
import { rememberClientChildTenant } from "@/components/clients/clientChildTenantLink";

export function useCreateOrgQuickCreate(input: {
  client: { id: string; tenant_id?: string | null } | null;
  onCreated?: (tenantId: string) => void;
}) {
  return useMutation({
    mutationFn: async () => {
      const client = input.client;
      if (!client?.id || !client.tenant_id) {
        throw new Error("missing client");
      }
      const resources = await loadShareableResourcesForClient(
        client.id,
        client.tenant_id,
      );
      const selection = quickShareSelectionFromResources(resources);
      const { data, error } = await supabase.functions.invoke(
        "create-org-for-client",
        {
          body: {
            client_id: client.id,
            share_llm: false,
            clone_carmen: false,
            copy_client_details: true,
            share_integration_ids: selection.integration_ids,
            share_social_page_ids: selection.social_page_ids,
            share_wordpress_site_ids: selection.wordpress_site_ids,
            share_crm_table_ids: selection.crm_table_ids,
            share_automation_ids: [],
          },
        },
      );
      if (error) {
        throw error;
      }
      if (data?.error) {
        throw new Error(data.error);
      }
      return data as OrgCreatedResult;
    },
    onSuccess: (data) => {
      rememberClientChildTenant(input.client!.id, data.tenant);
      input.onCreated?.(data.tenant.id);
      toast.success(`ארגון ללקוח נוצר: ${data.tenant.name}`);
    },
    onError: (e: any) => {
      toast.error("שגיאה ביצירת הארגון: " + (e?.message || "אירעה שגיאה"));
    },
  });
}
