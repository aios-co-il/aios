import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "./errorMessage";
import { articleImportPayload } from "./importPayload";
import { readImportRows } from "./importWorkbook";
import { publishingDb as db } from "./publishingQueries";
import type { ClientOption, ImportRow, PublishingSite } from "./types";

/** What the Excel import needs from the studio. */
type ArticleImportInput = {
  tenantId: string;
  sites: Array<PublishingSite>;
  siteByKey: Map<string, PublishingSite>;
  clientByName: Map<string, ClientOption>;
  setBusy: (busy: boolean) => void;
};

/** The Excel import: read a workbook into editable preview rows, then save them as article tasks. */
export function useArticleImport({
  tenantId,
  sites,
  siteByKey,
  clientByName,
  setBusy,
}: ArticleImportInput) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewRows, setPreviewRows] = useState<Array<ImportRow>>([]);
  const [fileName, setFileName] = useState("");
  const [sheetCount, setSheetCount] = useState(0);

  /** Reads the chosen workbook into preview rows. */
  async function parseWorkbook(file: File) {
    setBusy(true);
    try {
      const { rows: unique, sheetCount: sheets } = await readImportRows(file);
      setPreviewRows(unique);
      setFileName(file.name);
      setSheetCount(sheets);
      const invalid = unique.filter((row) => row.errors.length).length;
      toast.success(
        `נקלטו ${unique.length} משימות מתוך ${sheets} גיליונות${invalid ? ` · ${invalid} דורשות תיקון` : ""}`,
      );
    } catch (error: unknown) {
      toast.error(errorMessage(error, "קריאת קובץ האקסל נכשלה"));
    } finally {
      setBusy(false);
    }
  }

  /** Applies a manual correction to one preview row. */
  function updatePreview(index: number, patch: Partial<ImportRow>) {
    setPreviewRows((rows) =>
      rows.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    );
  }

  /** Records the import and upserts its rows, skipping tasks that already exist. */
  async function importRows() {
    if (!previewRows.length || !sites.length) {
      return;
    }
    const invalidRows = previewRows.filter((row) => row.errors.length);
    if (invalidRows.length) {
      return toast.error(
        `יש ${invalidRows.length} שורות עם שדות חסרים או URL לא תקין`,
      );
    }
    setBusy(true);
    try {
      const { data: importRecord, error: importError } = await db
        .from("publishing_imports")
        .insert({
          tenant_id: tenantId,
          file_name: fileName,
          sheet_count: sheetCount,
          row_count: previewRows.length,
          status: "processing",
        })
        .select("id")
        .single();
      if (importError) {
        throw importError;
      }
      const payload = articleImportPayload(previewRows, {
        tenantId,
        importId: importRecord.id,
        siteByKey,
        clientByName,
      });
      const { data: inserted, error } = await db
        .from("publishing_articles")
        .upsert(payload, {
          onConflict: "tenant_id,target_url,primary_keyword,proposed_topic",
        })
        .select("id");
      if (error) {
        throw error;
      }
      const importedCount = inserted?.length ?? 0;
      await db
        .from("publishing_imports")
        .update({
          status: "completed",
          imported_count: importedCount,
          duplicate_count: previewRows.length - importedCount,
        })
        .eq("id", importRecord.id);
      setPreviewRows([]);
      setFileName("");
      await queryClient.invalidateQueries({
        queryKey: ["publishing-articles", tenantId],
      });
      toast.success(
        `${importedCount} משימות מאמר נשמרו; ${previewRows.length - importedCount} כפילויות דולגו`,
      );
    } catch (error: unknown) {
      toast.error(errorMessage(error, "ייבוא המשימות נכשל"));
    } finally {
      setBusy(false);
    }
  }

  return {
    inputRef,
    previewRows,
    fileName,
    sheetCount,
    parseWorkbook,
    updatePreview,
    importRows,
  };
}
