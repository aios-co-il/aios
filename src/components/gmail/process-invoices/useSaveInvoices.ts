import type { Dispatch, SetStateAction } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { invoiceToSave } from "./invoiceToSave";
import {
  gmailInvoiceKey,
  saveGmailInvoices,
  type GmailInvoiceToSave,
} from "./saveGmailInvoices";
import type { InvoiceResult } from "./types";

/** Saves the ready rows as supplier invoices and marks the ones that were saved. */
export function useSaveInvoices(
  tenantId: string | null | undefined,
  results: Array<InvoiceResult>,
  setResults: Dispatch<SetStateAction<Array<InvoiceResult>>>,
) {
  const saveMutation = useMutation({
    mutationFn: (rows: Array<GmailInvoiceToSave>) => {
      if (!tenantId) {
        throw new Error("No tenant is selected");
      }

      return saveGmailInvoices(tenantId, rows);
    },
    onSuccess: (savedKeys, rows) => {
      setResults((previous) => markSaved(previous, savedKeys));
      if (savedKeys.length > 0) {
        toast.success(`${savedKeys.length} חשבוניות נשמרו בהצלחה!`);
      }
      if (savedKeys.length < rows.length) {
        toast.error(
          `${rows.length - savedKeys.length} חשבוניות לא נשמרו. אפשר לנסות שוב.`,
        );
      }
    },
    onError: (error) => {
      console.error("Gmail invoices save failed:", error);
      toast.error("שגיאה בשמירת החשבוניות");
    },
  });

  /** Saves every row that is ready, or says why nothing can be saved. */
  function handleSaveAll() {
    const rows = results.flatMap((result) => invoiceToSave(result));
    if (rows.length === 0) {
      toast.error("אין חשבוניות לשמירה. וודא ששייכת ספק לכל חשבונית.");
      return;
    }
    saveMutation.mutate(rows);
  }

  return { saving: saveMutation.isPending, handleSaveAll };
}

/** Marks the rows whose attachment key is among the saved keys. */
function markSaved(results: Array<InvoiceResult>, savedKeys: Array<string>) {
  return results.map((result) => {
    const { messageId, partId } = result;
    const wasSaved =
      partId !== undefined &&
      savedKeys.includes(gmailInvoiceKey({ messageId, partId }));

    return wasSaved ? { ...result, saved: true } : result;
  });
}
