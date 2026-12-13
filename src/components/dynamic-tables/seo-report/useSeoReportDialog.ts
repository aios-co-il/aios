import { useState } from "react";
import { useTenant } from "@/contexts/TenantContext";
import { readReportSections } from "./seoReportSections";
import { useNewSeoReportForm } from "./useNewSeoReportForm";
import { useSeoReportActions } from "./useSeoReportActions";
import { useSeoReportDomain } from "./useSeoReportDomain";
import { useSeoReportSources } from "./useSeoReportSources";

/** The SEO report dialog's props. */
export interface SeoReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignedClientIds?: Array<string>;
}

/** Everything the SEO report dialog shows and does, for the chosen client. */
export function useSeoReportDialog({
  open,
  onOpenChange,
  assignedClientIds,
}: SeoReportDialogProps) {
  const { currentTenantId, currentTenant } = useTenant();
  const [selectedClient, setSelectedClient] = useState("");
  const sources = useSeoReportSources(
    currentTenantId,
    selectedClient,
    open,
    assignedClientIds,
  );
  const domain = useSeoReportDomain(
    selectedClient,
    sources.reports,
    sources.clients,
  );
  const form = useNewSeoReportForm({
    selectedClient,
    clientPreferredDomain: domain.clientPreferredDomain,
    ahrefsProjects: sources.ahrefsProjects,
    gscIntegrations: sources.gscIntegrations,
    gaIntegrations: sources.gaIntegrations,
  });
  const reportData = domain.latestReport?.report_data;
  const actions = useSeoReportActions({
    tenantId: currentTenantId,
    tenantSlug: currentTenant?.slug || "",
    selectedClient,
    selectedClientObj: domain.selectedClientObj,
    selectedDomain: domain.selectedDomain,
    latestReport: domain.latestReport,
    ahrefsProjects: sources.ahrefsProjects,
    form,
    onOpenChange,
  });

  return {
    selectedClient,
    setSelectedClient,
    sources,
    domain,
    form,
    actions,
    reportData,
    sections: readReportSections(reportData),
  };
}

/** The dialog state the body components read. */
export type SeoReportDialogState = ReturnType<typeof useSeoReportDialog>;
