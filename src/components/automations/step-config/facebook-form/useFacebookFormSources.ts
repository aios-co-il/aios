import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { TENANT_INTEGRATION_PUBLIC_COLUMNS } from "@/lib/tenantIntegrationsClient";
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
        .select(TENANT_INTEGRATION_PUBLIC_COLUMNS)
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
  _accessToken: string | null,
  open: boolean,
) {
  return useQuery({
    queryKey: ["fb-pages-for-flow", integrationId],
    queryFn: async () => {
      if (!integrationId || !tenantId) {
        return [];
      }
      const { data, error } = await supabase.functions.invoke(
        "get-facebook-forms",
        { body: { tenant_id: tenantId, integration_id: integrationId } },
      );
      if (error || data?.error) {
        return [];
      }
      return (data?.pages as Array<FacebookPage>) || [];
    },
    enabled: !!integrationId && !!tenantId && open,
  });
}

/** Lead forms of one page; empty when Facebook refuses. */
export function useFacebookForms(
  tenantId: string | undefined,
  pageId: string,
  integrationId: string,
  pageToken: string | null,
  open: boolean,
) {
  return useQuery({
    queryKey: ["fb-forms-for-flow", pageId, integrationId, pageToken],
    queryFn: async () => {
      if (!integrationId || !pageId || !tenantId) {
        return [];
      }
      const { data, error } = await supabase.functions.invoke(
        "get-facebook-forms",
        {
          body: {
            tenant_id: tenantId,
            page_id: pageId,
            integration_id: integrationId,
            page_access_token: pageToken,
          },
        },
      );
      if (error || data?.error) {
        return [];
      }
      return (data?.forms as Array<FacebookForm>) || [];
    },
    enabled: !!integrationId && !!pageId && !!tenantId && open,
  });
}
