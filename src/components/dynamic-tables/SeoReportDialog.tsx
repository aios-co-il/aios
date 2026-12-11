import { TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ClientSearchSelect } from "./seo-report/ClientSearchSelect";
import { SeoReportBody } from "./seo-report/SeoReportBody";
import {
  useSeoReportDialog,
  type SeoReportDialogProps,
} from "./seo-report/useSeoReportDialog";

/**
 * SEO report dialog: pick a client, see its latest Ahrefs report (and turn it
 * into a table), or create a new unified SEO report table from its sources.
 */
export function SeoReportDialog(props: SeoReportDialogProps) {
  const state = useSeoReportDialog(props);
  const { open, onOpenChange } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-5xl max-h-[85vh] overflow-y-auto"
        dir="rtl"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            דוח SEO
          </DialogTitle>
          <DialogDescription>
            בחר לקוח כדי לצפות בנתוני SEO שהתקבלו מהאינטגרציה
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>בחר לקוח</Label>
            <ClientSearchSelect
              clients={state.sources.clients}
              selectedClient={state.selectedClient}
              onSelect={state.setSelectedClient}
            />
          </div>
          {state.selectedClient && <SeoReportBody state={state} />}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            סגור
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
