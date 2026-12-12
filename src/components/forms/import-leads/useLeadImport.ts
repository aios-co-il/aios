import { useRef, useState } from "react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useImportActions } from "./useImportActions";
import { useImportDerived } from "./useImportDerived";
import { useImportLookups } from "./useImportLookups";
import type { FieldMapping, NewValueItem, SheetRow, Step } from "./types";

/** Everything the lead import dialog shows and does. */
export function useLeadImport() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("upload");
  const [isLoading, setIsLoading] = useState(false);
  const [fileName, setFileName] = useState("");
  const [rawData, setRawData] = useState<Array<SheetRow>>([]);
  const [csvColumns, setCsvColumns] = useState<Array<string>>([]);
  const [mappings, setMappings] = useState<Array<FieldMapping>>([]);
  const [defaultAgencyId, setDefaultAgencyId] = useState<string>("");
  const [defaultSalesPersonId, setDefaultSalesPersonId] = useState<string>("");
  const [importResult, setImportResult] = useState<{
    updates: number;
    inserts: number;
    leadUpdates?: number;
  } | null>(null);
  const [newValues, setNewValues] = useState<Array<NewValueItem>>([]);

  const { tenantId } = useCurrentTenant();
  const lookups = useImportLookups(tenantId, open, defaultAgencyId);
  const derived = useImportDerived(
    rawData,
    mappings,
    lookups.systemFields,
    lookups.existingStatuses,
    lookups.existingTags,
  );

  /** Back to an empty upload step. */
  function resetState() {
    setStep("upload");
    setFileName("");
    setRawData([]);
    setCsvColumns([]);
    setMappings([]);
    setDefaultAgencyId("");
    setDefaultSalesPersonId("");
    setImportResult(null);
    setNewValues([]);
  }

  /** Closes the dialog and forgets the file. */
  function handleClose() {
    setOpen(false);
    resetState();
  }

  /** Points a column at a system field ("skip": none). */
  function updateMapping(csvColumn: string, systemField: string | null) {
    setMappings((prev) =>
      prev.map((m) =>
        m.csvColumn === csvColumn
          ? { ...m, systemField: systemField === "skip" ? null : systemField }
          : m,
      ),
    );
  }

  /** Shows the preview with the statuses and tags the import will create. */
  function handleProceedToPreview() {
    setNewValues(derived.detectNewValues);
    setStep("preview");
  }

  /** Sets the color a new status or tag will get. */
  function updateNewValueColor(
    value: string,
    type: "status" | "tag",
    color: string,
  ) {
    setNewValues((prev) =>
      prev.map((item) =>
        item.value === value && item.type === type ? { ...item, color } : item,
      ),
    );
  }

  const state = {
    open,
    step,
    isLoading,
    fileName,
    rawData,
    csvColumns,
    mappings,
    defaultAgencyId,
    defaultSalesPersonId,
    importResult,
    newValues,
  };
  const actions = useImportActions(tenantId, state, lookups, derived, {
    setStep,
    setIsLoading,
    setFileName,
    setRawData,
    setCsvColumns,
    setMappings,
    setImportResult,
  });
  return {
    fileInputRef,
    ...state,
    ...lookups,
    ...derived,
    ...actions,
    setOpen,
    setStep,
    setDefaultAgencyId,
    setDefaultSalesPersonId,
    resetState,
    handleClose,
    updateMapping,
    handleProceedToPreview,
    updateNewValueColor,
  };
}

/** The dialog model the steps render from. */
export type LeadImportModel = ReturnType<typeof useLeadImport>;
