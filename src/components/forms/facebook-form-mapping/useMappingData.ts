/* eslint-disable @typescript-eslint/no-explicit-any -- integration settings JSON is untyped */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The tenant's clients a form can route its leads to. */
export function useRoutingClients(tenantId: string) {
  const { data: clients = [] } = useQuery({
    queryKey: ["clients-for-facebook-form-routing", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id,name,contact_name,phone")
        .eq("tenant_id", tenantId)
        .order("name");
      if (error) {
        throw error;
      }
      return data ?? [];
    },
    enabled: Boolean(tenantId),
  });
  return clients;
}

/** The lead forms of the selected page, read with that page's token. */
export function usePageForms(
  tenantId: string,
  selectedPageId: string,
  effectiveAccessToken: string | null | undefined,
  effectivePageTokens: Record<string, string>,
  manualPageToken: string,
) {
  return useQuery({
    queryKey: [
      "facebook-forms",
      selectedPageId,
      effectiveAccessToken,
      effectivePageTokens[selectedPageId],
    ],
    queryFn: async () => {
      if (!effectiveAccessToken || !selectedPageId) {
        return { forms: [] };
      }
      // Use page-specific token from the effective tokens map
      const pageAccessToken =
        effectivePageTokens[selectedPageId] || manualPageToken || null;
      const { data, error } = await supabase.functions.invoke(
        "get-facebook-forms",
        {
          body: {
            tenant_id: tenantId,
            page_id: selectedPageId,
            access_token: effectiveAccessToken,
            page_access_token: pageAccessToken,
          },
        },
      );
      if (error) {
        throw error;
      }
      return data;
    },
    enabled:
      !!effectiveAccessToken &&
      !!selectedPageId &&
      !!effectivePageTokens[selectedPageId],
  });
}

/** The integration's saved settings: page id and form mappings. */
export function useIntegrationSettings(integrationId: string | null) {
  const { data: existingSettings } = useQuery({
    queryKey: ["facebook-integration-settings", integrationId],
    queryFn: async () => {
      if (!integrationId) {
        return null;
      }
      const { data, error } = await supabase
        .from("tenant_integrations")
        .select("settings")
        .eq("id", integrationId)
        .single();
      if (error) {
        throw error;
      }
      return data?.settings as any;
    },
    enabled: !!integrationId,
  });
  return existingSettings;
}
