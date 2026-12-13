import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { SeoMonthlyWork } from "@/lib/seoMonthlyWork";
import { saveErrorMessage, saveMonthlyWork } from "./saveMonthlyWork";
import type { MonthlyEditor } from "./useMonthlyEditor";
import type { MonthlyReportData } from "./useMonthlyReportData";

/** Inputs for saving the month and keeping its share in step. */
export interface MonthlySaveInput {
  data: MonthlyReportData;
  editor: MonthlyEditor;
  clientId: string;
  tenantId: string;
  userId?: string;
  selectedMonth: string;
  upsertShare: (overrides?: { work?: SeoMonthlyWork }) => Promise<string>;
}

/**
 * Saves the month's work, refreshes every query that reads it, and
 * re-publishes the public share when one exists so it matches the app.
 */
export function useMonthlySave(input: MonthlySaveInput) {
  const queryClient = useQueryClient();
  const { data, editor, clientId, selectedMonth } = input;
  /** Marks a query family stale. */
  function invalidate(queryKey: Array<unknown>) {
    queryClient.invalidateQueries({ queryKey });
  }
  return useMutation({
    mutationFn: async () =>
      saveMonthlyWork({
        userId: input.userId,
        saveTenantId:
          data.row?.tenant_id || data.client?.tenant_id || input.tenantId || "",
        clientId,
        month: selectedMonth,
        status: editor.status,
        work: editor.work,
      }),
    onSuccess: async (cleaned) => {
      editor.setWork(cleaned);
      editor.setDirty(false);
      toast.success("סיכום העבודה החודשית נשמר");
      invalidate(["seo-monthly-work", clientId, selectedMonth]);
      invalidate(["seo-monthly-months", clientId]);
      invalidate(["seo-monthly-recent-links", clientId]);
      invalidate(["seo-monthly-history", clientId]);
      invalidate(["seo-monthly-latest"]);
      invalidate(["seo-monthly-single", clientId]);
      if (data.existingShare?.share_token) {
        try {
          await input.upsertShare({ work: cleaned });
          invalidate(["seo-monthly-share", clientId, selectedMonth]);
        } catch (err) {
          console.warn(
            "Failed to refresh public SEO monthly snapshot after save",
            err,
          );
        }
      }
    },
    onError: (err) => {
      toast.error(saveErrorMessage(err));
    },
  });
}
