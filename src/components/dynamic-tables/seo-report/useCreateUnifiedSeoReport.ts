import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { createUnifiedSeoTable } from "./createSeoReportTable";
import { normalizeDomain } from "./normalizeDomain";
import { seoTableName } from "./seoReportSections";
import type { SeoReportActionsInput } from "./seoReportActionsInput";

/** Picks "none" as no source. */
function sourceOrNull(value: string): string | null {
  return value !== "none" ? value : null;
}

/**
 * Creates a unified SEO report table from the new-report form: pulls an
 * Ahrefs snapshot when there is a domain, then creates the table.
 */
export function useCreateUnifiedSeoReport(
  input: SeoReportActionsInput & { openCreatedTable: (slug: string) => void },
) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreatingReport, setIsCreatingReport] = useState(false);
  const { form, tenantId, selectedClient, selectedClientObj } = input;

  const hasAnySource =
    !!form.domainInput.trim() ||
    form.selectedAhrefsProject !== "none" ||
    form.selectedGscIntegrationId !== "none" ||
    form.selectedGaIntegrationId !== "none";
  const canCreate =
    !!selectedClient &&
    hasAnySource &&
    !!(form.domainInput.trim() || form.selectedAhrefsProject !== "none");

  /** Resolves the report's domain from the form or the picked Ahrefs project. */
  function reportDomain(): string {
    return (
      normalizeDomain(form.domainInput) ||
      (form.selectedAhrefsProject !== "none"
        ? input.ahrefsProjects.find(
            (p) => String(p.project_id) === form.selectedAhrefsProject,
          )?.domain || ""
        : "")
    );
  }

  /** Creates the report table and opens it. */
  async function handleCreateReport() {
    if (!selectedClient || !canCreate) {
      return;
    }
    setIsCreatingReport(true);
    try {
      const domain = reportDomain();
      if (domain) {
        try {
          await supabase.functions.invoke("fetch-ahrefs-snapshot", {
            body: { clientId: selectedClient, domain },
          });
        } catch (err) {
          console.warn(
            "[SeoReportDialog] fetch-ahrefs-snapshot failed (continuing):",
            err,
          );
        }
      }
      const slug = `seo-report-${selectedClient}-${Date.now()}`;
      await createUnifiedSeoTable({
        tenantId,
        client: selectedClientObj,
        clientId: selectedClient,
        name: seoTableName(domain, selectedClientObj?.name || "") || `דוח SEO`,
        slug,
        domain,
        sources: {
          ahrefsProjectId: sourceOrNull(form.selectedAhrefsProject),
          gscIntegrationId: sourceOrNull(form.selectedGscIntegrationId),
          gscSiteUrl: form.selectedGscSite,
          gaIntegrationId: sourceOrNull(form.selectedGaIntegrationId),
          gaPropertyId: form.selectedGaProperty,
        },
      });
      toast({ title: "דוח ה-SEO נוצר בהצלחה" });
      queryClient.invalidateQueries({
        queryKey: ["seo-reports", tenantId, selectedClient],
      });
      queryClient.invalidateQueries({ queryKey: ["ahrefs-reports", tenantId] });
      queryClient.invalidateQueries({ queryKey: ["crm-tables", tenantId] });
      input.openCreatedTable(slug);
    } catch (err: unknown) {
      toast({
        title: "שגיאה ביצירת דוח SEO",
        description: (err as Error | null)?.message || "נסה שוב מאוחר יותר",
        variant: "destructive",
      });
    } finally {
      setIsCreatingReport(false);
    }
  }

  return { isCreatingReport, canCreate, handleCreateReport };
}
