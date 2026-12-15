/* eslint-disable @typescript-eslint/no-explicit-any -- integration rows are untyped here */
import { useEffect, useState } from "react";
import { useUserIntegrations } from "@/hooks/useUserIntegrations";

/**
 * The user's Facebook connections and the chosen one: keeps a valid choice,
 * preferring the user's own connection.
 */
export function useFacebookConnection(
  tenantId: string | null | undefined,
  open: boolean,
) {
  const [selectedIntegrationId, setSelectedIntegrationId] = useState("");
  const { data: fbIntegrations = [], isLoading: loadingIntegrations } =
    useUserIntegrations(tenantId, "facebook_lead_ads", {
      enabled: open,
    });

  useEffect(() => {
    if (!open) {
      return;
    }
    if (fbIntegrations.length === 0) {
      setSelectedIntegrationId("");
      return;
    }
    if (
      !selectedIntegrationId ||
      !fbIntegrations.some(
        (integration: any) => integration.id === selectedIntegrationId,
      )
    ) {
      const preferred =
        (fbIntegrations as Array<any>).find(
          (integration) => integration._isOwn,
        ) || fbIntegrations[0];
      setSelectedIntegrationId((preferred as any).id);
    }
  }, [fbIntegrations, open, selectedIntegrationId]);

  return {
    fbIntegrations,
    loadingIntegrations,
    selectedIntegrationId,
    setSelectedIntegrationId,
  };
}
