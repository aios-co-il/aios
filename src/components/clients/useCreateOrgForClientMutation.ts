import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { OrgCreatedResult } from "@/components/clients/CreateOrgForClientResult";
import { rememberClientChildTenant } from "@/components/clients/clientChildTenantLink";
import { toast } from "sonner";
import type { CreateOrgShareSelection } from "@/lib/createOrgSharing";

export function useCreateOrgForClientMutation(input: {
  client: { id: string; tenant_id?: string | null } | null;
  shareLlm: boolean;
  cloneCarmen: boolean;
  copyClientDetails: boolean;
  selection: CreateOrgShareSelection;
  onCreated?: (tenantId: string) => void;
  onSuccessResult: (data: OrgCreatedResult) => void;
}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const client = input.client;
      if (!client) {
        throw new Error("missing client");
      }
      const { data, error } = await supabase.functions.invoke(
        "create-org-for-client",
        {
          body: {
            client_id: client.id,
            share_llm: input.shareLlm,
            clone_carmen: input.cloneCarmen,
            copy_client_details: input.copyClientDetails,
            share_integration_ids: input.selection.integration_ids,
            share_social_page_ids: input.selection.social_page_ids,
            share_wordpress_site_ids: input.selection.wordpress_site_ids,
            share_crm_table_ids: input.selection.crm_table_ids,
            share_automation_ids: input.selection.automation_ids,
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
      input.onSuccessResult(data);
      if (input.client?.id) {
        rememberClientChildTenant(input.client.id, data.tenant);
      }
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      input.onCreated?.(data.tenant.id);
    },
    onError: (e: any) => {
      toast.error("שגיאה ביצירת הארגון: " + (e?.message || "אירעה שגיאה"));
    },
  });
}
