/* eslint-disable @typescript-eslint/no-explicit-any -- caught errors are untyped */
import type { ChangeEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { autoDetectMappings, parseLeadFile } from "./parseLeadFile";
import { runLeadImport } from "./runLeadImport";
import type { useImportDerived } from "./useImportDerived";
import type { useImportLookups } from "./useImportLookups";
import type { ImportSetters, ImportState } from "./types";

const LEAD_QUERY_KEYS = [
  "leads-kanban",
  "leads-table",
  "leads-count",
  "lead-statuses",
  "chat-tags",
  "leads-tags-bulk",
  "lead-updates",
];

/** Reading the uploaded file and running the import. */
export function useImportActions(
  tenantId: string | null | undefined,
  state: ImportState,
  lookups: ReturnType<typeof useImportLookups>,
  derived: ReturnType<typeof useImportDerived>,
  set: ImportSetters,
) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  /** Reads a CSV or Excel file and guesses each column's field. */
  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!["csv", "xlsx", "xls"].includes(extension || "")) {
      toast({
        title: "שגיאה",
        description: "יש להעלות קובץ CSV או Excel בלבד",
        variant: "destructive",
      });
      return;
    }

    set.setIsLoading(true);
    try {
      const data = await parseLeadFile(file);

      if (data.length === 0) {
        throw new Error("לא נמצאו נתונים בקובץ");
      }

      // Extract columns from first row
      const columns = Object.keys(data[0]);
      const autoMappings = autoDetectMappings(data, columns);

      set.setFileName(file.name);
      set.setRawData(data);
      set.setCsvColumns(columns);
      set.setMappings(autoMappings);
      set.setStep("mapping");
    } catch (error: any) {
      toast({
        title: "שגיאה בקריאת הקובץ",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      set.setIsLoading(false);
    }
  }

  /** Imports the mapped rows and reports the counts. */
  async function handleImport() {
    if (!tenantId) {
      toast({
        title: "שגיאה",
        description: "לא נמצא ארגון",
        variant: "destructive",
      });
      return;
    }

    const missing = derived.missingRequiredFields;
    if (missing.length > 0) {
      toast({
        title: "שגיאה",
        description: `חובה למפות את השדות: ${missing.map((f) => f.label).join(", ")}`,
        variant: "destructive",
      });
      return;
    }

    set.setStep("importing");
    set.setIsLoading(true);

    try {
      const result = await runLeadImport({
        tenantId,
        ...state,
        existingStatuses: lookups.existingStatuses,
        existingTags: lookups.existingTags,
      });
      set.setImportResult(result);
      for (const key of LEAD_QUERY_KEYS) {
        queryClient.invalidateQueries({ queryKey: [key, tenantId] });
      }

      toast({
        title: "הצלחה!",
        description: `${result.updates} לידים עודכנו, ${result.inserts} לידים חדשים נוספו${result.leadUpdates > 0 ? `, ${result.leadUpdates} עדכונים נוספו` : ""}`,
      });
    } catch (error: any) {
      console.error("Error importing leads:", error);
      toast({
        title: "שגיאה בייבוא",
        description: error.message,
        variant: "destructive",
      });
      set.setStep("preview");
    } finally {
      set.setIsLoading(false);
    }
  }

  return { handleFileUpload, handleImport };
}
