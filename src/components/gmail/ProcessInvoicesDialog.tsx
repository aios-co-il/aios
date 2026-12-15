import { Sparkles } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { InvoiceResultsTable } from "./process-invoices/InvoiceResultsTable";
import { ProcessIntro } from "./process-invoices/ProcessIntro";
import { ProcessInvoicesFooter } from "./process-invoices/ProcessInvoicesFooter";
import { ResultNotes } from "./process-invoices/ResultNotes";
import { isReadyToSave, isValidResult } from "./process-invoices/types";
import { useInvoiceSuppliers } from "./process-invoices/useInvoiceSuppliers";
import { useProcessInvoices } from "./process-invoices/useProcessInvoices";
import { useSaveInvoices } from "./process-invoices/useSaveInvoices";

interface ProcessInvoicesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  messageIds: Array<string>;
}

/** Reads invoices from the chosen Gmail messages, lets the user review them and saves them per supplier. */
export function ProcessInvoicesDialog({
  open,
  onOpenChange,
  messageIds,
}: ProcessInvoicesDialogProps) {
  const { tenantId } = useCurrentTenant();
  const suppliers = useInvoiceSuppliers(tenantId, open);
  const review = useProcessInvoices(messageIds, tenantId);
  const { results } = review;
  const save = useSaveInvoices(tenantId, results, review.setResults);
  const validResults = results.filter(isValidResult);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
        dir="rtl"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            עיבוד חשבוניות מאימיילים
          </DialogTitle>
        </DialogHeader>

        {results.length === 0 ? (
          <ProcessIntro
            messageCount={messageIds.length}
            processing={review.processing}
            onProcess={review.handleProcess}
          />
        ) : (
          <>
            <ScrollArea className="flex-1 max-h-[60vh]">
              {validResults.length > 0 && (
                <InvoiceResultsTable
                  results={results}
                  validResults={validResults}
                  suppliers={suppliers}
                  updateResult={review.updateResult}
                />
              )}
              <ResultNotes
                skippedCount={results.filter((r) => r.skipped).length}
                errorCount={results.filter((r) => r.error && !r.skipped).length}
              />
            </ScrollArea>

            <ProcessInvoicesFooter
              readyCount={validResults.filter(isReadyToSave).length}
              saving={save.saving}
              onClose={() => onOpenChange(false)}
              onSave={save.handleSaveAll}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
