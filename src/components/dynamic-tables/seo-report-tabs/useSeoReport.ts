import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useResolvedGscIntegration } from "@/hooks/useResolvedGscIntegration";
import { useSeoScope } from "@/hooks/useSeoScope";
import { readSeoTableLinks } from "./seoTableLinks";
import { useAhrefsTracked } from "./useAhrefsTracked";
import { useClientWebsite } from "./useClientWebsite";
import { useGaRecords } from "./useGaRecords";
import { useLinkedTableId } from "./useLinkedTableId";
import { useSeoIntegrations } from "./useSeoIntegrations";
import { useSeoLinkSave } from "./useSeoLinkSave";
import { useSeoTabs } from "./useSeoTabs";

/**
 * Everything the SEO report shows: the client's SEO scope, saved links,
 * selected GA/GSC tables, GA records and the active tab.
 */
export function useSeoReport(clientId: string, tenantId: string | undefined) {
  const queryClient = useQueryClient();
  const { data: scope } = useSeoScope(clientId);
  const accessibleTenantIds = scope?.accessibleTenantIds || [];
  const seoTable = scope?.seoTable || null;
  const reportTenantId =
    seoTable?.tenant_id || scope?.clientTenantId || tenantId || "";
  /** The one domain this client's SEO artifacts may come from. */
  const expectedDomain = scope?.expectedDomain || "";
  const tracked = useAhrefsTracked(
    clientId,
    accessibleTenantIds,
    expectedDomain,
  );
  const clientWebsite = useClientWebsite(clientId);
  const links = readSeoTableLinks(seoTable, {
    clientGscSiteUrl: scope?.clientGscSiteUrl,
    expectedDomain,
  });
  // Org-wide GSC fallback, so the tab works without the viewer's own OAuth.
  const resolvedGsc = useResolvedGscIntegration({
    clientId,
    tenantIds: accessibleTenantIds,
    savedSiteUrl: links.savedGscSiteUrl,
    expectedDomain,
  });
  const gaTables = scope?.gaTables || [];
  const gscTables = scope?.gscTables || [];
  const saveLinkMutation = useSeoLinkSave(seoTable, clientId);
  /** Saves one key of the SEO table's integration_settings. */
  function saveLink(key: string, value: string) {
    saveLinkMutation.mutate({ key, value });
  }
  const [selectedGaTableId, setSelectedGaTableId] = useLinkedTableId({
    savedId: links.savedGaTableId,
    tables: gaTables,
    clientId,
    seoTableId: seoTable?.id,
    save: (value) => saveLink("linkedGaTableId", value),
  });
  const [selectedGscTableId, setSelectedGscTableId] = useLinkedTableId({
    savedId: links.savedGscTableId,
    tables: gscTables,
    clientId,
    seoTableId: seoTable?.id,
    save: (value) => saveLink("linkedGscTableId", value),
  });
  const [showGaDialog, setShowGaDialog] = useState(false);
  const { gaRecords, syncGa } = useGaRecords(selectedGaTableId);
  const { gscIntegrations, gaIntegrations } =
    useSeoIntegrations(accessibleTenantIds);
  const hasGa =
    gaTables.length > 0 ||
    (Array.isArray(gaIntegrations) && gaIntegrations.length > 0);
  const hasGsc =
    (Array.isArray(gscIntegrations) && gscIntegrations.length > 0) ||
    gscTables.length > 0 ||
    !!links.savedGscTableId ||
    !!resolvedGsc.integrationId ||
    !!links.savedGscSiteUrl;
  const tabs = useSeoTabs(hasGsc, hasGa);

  const gscDomain =
    links.savedGscSiteUrl ||
    expectedDomain ||
    links.targetDomain ||
    clientWebsite;
  /** Closes the new-connection dialog and reloads the scope's tables. */
  function onGaDialogChange(open: boolean) {
    setShowGaDialog(open);
    if (!open) {
      queryClient.invalidateQueries({ queryKey: ["seo-scope", clientId] });
    }
  }

  return {
    accessibleTenantIds,
    reportTenantId,
    expectedDomain,
    tracked,
    links,
    resolvedGsc,
    gaTables,
    gscTables,
    saveLink,
    selectedGaTableId,
    setSelectedGaTableId,
    selectedGscTableId,
    setSelectedGscTableId,
    showGaDialog,
    setShowGaDialog,
    onGaDialogChange,
    gaRecords,
    syncGa,
    gscIntegrations,
    hasGa,
    hasGsc,
    gscDomain,
    tabs,
  };
}
