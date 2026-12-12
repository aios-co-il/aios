import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { FacebookForm, FacebookPage } from "../../facebookFormTypes";

/** The tenant's active Facebook Lead Ads connections, read while the picker is open. */
export function useFacebookIntegrations(
  tenantId: string | undefined,
  open: boolean,
) {
  return useQuery({
    queryKey: ["fb-integrations-for-flow", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("tenant_integrations")
        .select("id, integration_type, settings, api_key, is_active")
        .eq("tenant_id", tenantId)
        .eq("integration_type", "facebook_lead_ads")
        .eq("is_active", true);
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId && open,
  });
}

/** Pages the connection's token can see; empty when Facebook refuses. */
export function useFacebookPages(
  tenantId: string | undefined,
  integrationId: string,
  accessToken: string | null,
  open: boolean,
) {
  return useQuery({
    queryKey: ["fb-pages-for-flow", integrationId, accessToken],
    queryFn: async () => {
      if (!accessToken || !tenantId) {
        return [];
      }
      const { data, error } = await supabase.functions.invoke(
        "get-facebook-forms",
        { body: { tenant_id: tenantId, access_token: accessToken } },
      );
      if (error || data?.error) {
        return [];
      }
      return (data?.pages as Array<FacebookPage>) || [];
    },
    enabled: !!accessToken && !!tenantId && open,
  });
}

/** Lead forms of one page; empty when Facebook refuses. */
export function useFacebookForms(
  tenantId: string | undefined,
  pageId: string,
  accessToken: string | null,
  pageToken: string | null,
  open: boolean,
) {
  return useQuery({
    queryKey: ["fb-forms-for-flow", pageId, accessToken, pageToken],
    queryFn: async () => {
      if (!accessToken || !pageId || !tenantId) {
        return [];
      }
      const { data, error } = await supabase.functions.invoke(
        "get-facebook-forms",
        {
          body: {
            tenant_id: tenantId,
            page_id: pageId,
            access_token: accessToken,
            page_access_token: pageToken,
          },
        },
      );
      if (error || data?.error) {
        return [];
      }
      return (data?.forms as Array<FacebookForm>) || [];
    },
    enabled: !!accessToken && !!pageId && !!tenantId && open,
  });
}
