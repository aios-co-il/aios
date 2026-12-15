import { useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { saveGscClientSite } from "./saveGscClientSite";
import type { GscIntegrationRow, GscSite } from "./gscTypes";

/** Inputs for saving the chosen property and auto-linking by domain. */
export interface GscSiteUpdateInput {
  gscIntegration: GscIntegrationRow | null;
  isFallbackIntegration: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- integration settings JSON is untyped
  settings: any;
  clientSites: Record<string, string>;
  clientId: string;
  tenantId: string;
  availableSites: Array<GscSite>;
  matchedSiteUrl?: string;
  storedClientSiteIsUsable: boolean;
  onSiteSelected?: (siteUrl: string) => void;
}

/**
 * Saves a picked property. In fallback mode we don't own the integration
 * row, so only the report-level save runs. When this client has no usable
 * mapping and the report domain matches a usable property, it is linked
 * automatically.
 */
export function useGscSiteUpdate(input: GscSiteUpdateInput) {
  const queryClient = useQueryClient();
  const { gscIntegration, clientId, clientSites } = input;
  const updateSiteMutation = useMutation({
    mutationFn: async (siteUrl: string) => {
      if (!gscIntegration?.id || input.isFallbackIntegration) {
        return { siteUrl, dbUpdated: false };
      }
      return saveGscClientSite({
        integrationId: gscIntegration.id,
        settings: input.settings,
        clientSites,
        clientId,
        siteUrl,
        availableSites: input.availableSites,
      });
    },
    onSuccess: ({ siteUrl, dbUpdated }) => {
      queryClient.invalidateQueries({
        queryKey: ["user-integrations", input.tenantId],
      });
      queryClient.invalidateQueries({ queryKey: ["gsc-keyword-data"] });
      input.onSiteSelected?.(siteUrl);
      if (dbUpdated) {
        toast.success("הנכס עודכן");
      }
    },
  });

  useEffect(() => {
    if (
      gscIntegration?.id &&
      clientId &&
      (!clientSites[clientId] || !input.storedClientSiteIsUsable) &&
      input.matchedSiteUrl &&
      !updateSiteMutation.isPending
    ) {
      updateSiteMutation.mutate(input.matchedSiteUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    gscIntegration?.id,
    clientId,
    input.matchedSiteUrl,
    input.storedClientSiteIsUsable,
  ]);

  return updateSiteMutation;
}
