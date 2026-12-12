import type { ReactElement } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ImportingStep } from "./import-leads/ImportingStep";
import { MappingStep } from "./import-leads/MappingStep";
import { PreviewStep } from "./import-leads/PreviewStep";
import { UploadStep } from "./import-leads/UploadStep";
import { useLeadImport } from "./import-leads/useLeadImport";

/** Lead import from a spreadsheet; `trigger` replaces the default button. */
export function ImportLeadsWithMapping({
  trigger,
}: { trigger?: ReactElement } = {}) {
  const m = useLeadImport();
  const { step } = m;

  return (
    <Dialog
      open={m.open}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          m.handleClose();
        } else {
          m.setOpen(true);
        }
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" className="gap-2">
            <Upload className="h-4 w-4" />
            ייבוא לידים
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        dir="rtl"
        className="max-w-2xl w-[95vw] max-h-[90vh] flex flex-col overflow-hidden"
      >
        <DialogHeader className="flex-shrink-0">
          <DialogTitle>
            {step === "upload" && "ייבוא לידים מקובץ"}
            {step === "mapping" && "מיפוי שדות"}
            {step === "preview" && "תצוגה מקדימה"}
            {step === "importing" && "מייבא..."}
          </DialogTitle>
          <DialogDescription className="sr-only">
            ייבוא לידים מקובץ CSV או Excel
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-auto">
          {step === "upload" && <UploadStep m={m} />}
          {step === "mapping" && <MappingStep m={m} />}
          {step === "preview" && <PreviewStep m={m} />}
          {step === "importing" && <ImportingStep m={m} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
