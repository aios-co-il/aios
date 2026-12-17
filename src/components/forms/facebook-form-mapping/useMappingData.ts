import { parseLeadForms } from "./formMappings";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  credentialKey,
  pageTokenToSend,
  type FacebookCredential,
} from "./useFacebookPages";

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
  credential: FacebookCredential | null,
  effectivePageTokens: Record<string, string>,
  manualPageToken: string,
) {
  return useQuery({
    queryKey: [
      "facebook-forms",
      selectedPageId,
      credentialKey(credential),
      effectivePageTokens[selectedPageId],
    ],
    queryFn: async () => {
      if (!credential || !selectedPageId) {
        return { forms: [] };
      }
      // Use page-specific token from the effective tokens map; a token the
      // server holds is not sent, and the server looks it up.
      const pageAccessToken = pageTokenToSend(
        effectivePageTokens[selectedPageId] || manualPageToken,
      );
      const { data, error } = await supabase.functions.invoke(
        "get-facebook-forms",
        {
          body: {
            tenant_id: tenantId,
            page_id: selectedPageId,
            ...credential,
            page_access_token: pageAccessToken,
          },
        },
      );
      if (error) {
        throw error;
      }
      return parseLeadForms(data);
    },
    enabled:
      !!credential && !!selectedPageId && !!effectivePageTokens[selectedPageId],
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
      const settings = data?.settings;
      return settings &&
        typeof settings === "object" &&
        !Array.isArray(settings)
        ? settings
        : null;
    },
    enabled: !!integrationId,
  });
  return existingSettings;
}
