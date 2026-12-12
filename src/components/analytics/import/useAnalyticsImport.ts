import { useRef, useState, type ChangeEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Papa from "papaparse";
import { parsedRowsOf, type ParsedRow } from "./parseCsvRows";
import { useImportClients, useImportTrackingConfigs } from "./queries";
import { importParsedRows, type ImportResult } from "./runImport";

/** State and actions of the GA import dialog while it is open. */
export function useAnalyticsImport(tenantId: string | null, open: boolean) {
  const [parsedData, setParsedData] = useState<Array<ParsedRow>>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const clients = useImportClients(tenantId, open).data ?? [];
  const trackingConfigs = useImportTrackingConfigs(tenantId, open).data ?? [];

  /** Reads the chosen CSV into preview rows. */
  function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setImportResult(null);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setParsedData(parsedRowsOf(results.data));
      },
      error: (error) => {
        toast.error("שגיאה בקריאת הקובץ: " + error.message);
      },
    });
  }

  const importMutation = useMutation({
    mutationFn: () =>
      importParsedRows({
        tenantId,
        parsedData,
        trackingConfigs,
        selectedClientId,
      }),
    onSuccess: (result) => {
      setImportResult(result);
      if (result.success) {
        toast.success(`יובאו ${result.imported} רשומות בהצלחה!`);
        queryClient.invalidateQueries({
          queryKey: ["analytics_sessions", tenantId],
        });
      } else {
        toast.warning(
          `יובאו ${result.imported} רשומות עם ${result.errors.length} שגיאות`,
        );
      }
    },
    onError: (error) => {
      toast.error("שגיאה בייבוא: " + error.message);
    },
  });

  /** Runs the import; a failed import's rejection is left unhandled. */
  async function handleImport() {
    setIsImporting(true);
    try {
      await importMutation.mutateAsync();
    } finally {
      setIsImporting(false);
    }
  }

  /** Clears the file, preview, client choice and result. */
  function resetDialog() {
    setParsedData([]);
    setSelectedClientId("");
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return {
    parsedData,
    selectedClientId,
    setSelectedClientId,
    isImporting,
    importResult,
    fileInputRef,
    clients,
    handleFileSelect,
    handleImport,
    resetDialog,
  };
}
