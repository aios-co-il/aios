import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { InvoiceResult } from "./types";

/** Sends the chosen emails to `process-invoice-emails` and holds the rows to review. */
export function useProcessInvoices(
  messageIds: Array<string>,
  tenantId: string | null | undefined,
) {
  const [results, setResults] = useState<Array<InvoiceResult>>([]);
  const [processing, setProcessing] = useState(false);

  const processMutation = useMutation({
    mutationFn: async () => {
      setProcessing(true);
      const { data, error } = await supabase.functions.invoke(
        "process-invoice-emails",
        {
          body: { messageIds, tenantId },
        },
      );
      if (error) {
        throw error;
      }
      return data;
    },
    onSuccess: (data) => {
      const items = (data.results || []).map((r: InvoiceResult) => ({
        ...r,
        invoiceId: crypto.randomUUID(),
        selectedSupplierId: r.matchedSupplierId || "",
        saved: false,
      }));
      setResults(items);
      const valid = items.filter((r: InvoiceResult) => !r.error && !r.skipped);
      const skipped = items.filter((r: InvoiceResult) => r.skipped);
      toast.success(
        `נמצאו ${valid.length} חשבוניות${skipped.length ? `, ${skipped.length} בלי קבצים מצורפים` : ""}`,
      );
    },
    onError: (e: Error) => {
      toast.error("שגיאה בעיבוד: " + (e.message || ""));
    },
    onSettled: () => setProcessing(false),
  });

  /** Clears earlier rows and starts a new review. */
  function handleProcess() {
    setResults([]);
    processMutation.mutate();
  }

  /** Applies the user's edits to one row. */
  function updateResult(index: number, updates: Partial<InvoiceResult>) {
    setResults((prev) =>
      prev.map((r, i) => (i === index ? { ...r, ...updates } : r)),
    );
  }

  return { results, setResults, processing, handleProcess, updateResult };
}
