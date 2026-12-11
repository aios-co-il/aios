import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { invalidateClientCrmTablesQueries } from "@/lib/reportQueryCache";
import { createAhrefsReportTable } from "./createSeoReportTable";
import { seoTableName } from "./seoReportSections";
import { useCreateUnifiedSeoReport } from "./useCreateUnifiedSeoReport";
import type { SeoReportActionsInput } from "./seoReportActionsInput";

/**
 * The dialog's create actions: turn the shown Ahrefs report into a table, or
 * create a new unified SEO report table from the form. Both close the dialog
 * and open the new table.
 */
export function useSeoReportActions(input: SeoReportActionsInput) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [isCreatingTable, setIsCreatingTable] = useState(false);
  const { tenantId, tenantSlug, selectedClient, selectedClientObj } = input;

  /** Closes the dialog and opens the table that was just created. */
  function openCreatedTable(slug: string) {
    invalidateClientCrmTablesQueries(queryClient, tenantId, selectedClient);
    input.onOpenChange(false);
    if (tenantSlug) {
      navigate(`/t/${tenantSlug}/table/${slug}`);
    }
  }

  /** Creates a table from the shown Ahrefs report. */
  async function handleCreateTable() {
    const { latestReport } = input;
    if (!selectedClient || !latestReport) {
      return;
    }
    setIsCreatingTable(true);
    try {
      const domain =
        input.selectedDomain ||
        latestReport.report_data?.domain ||
        latestReport.domain ||
        "";
      const slug = `seo-report-${selectedClient}-${Date.now()}`;
      await createAhrefsReportTable({
        tenantId,
        client: selectedClientObj,
        clientId: selectedClient,
        name: seoTableName(domain, selectedClientObj?.name || ""),
        slug,
        domain,
      });
      toast({ title: "טבלת דוח SEO נוצרה בהצלחה!" });
      queryClient.invalidateQueries({ queryKey: ["crm-tables", tenantId] });
      openCreatedTable(slug);
    } catch (error: unknown) {
      toast({
        title: "שגיאה ביצירת הטבלה",
        description: (error as Error).message,
        variant: "destructive",
      });
    } finally {
      setIsCreatingTable(false);
    }
  }

  const unified = useCreateUnifiedSeoReport({ ...input, openCreatedTable });

  return { isCreatingTable, handleCreateTable, ...unified };
}
