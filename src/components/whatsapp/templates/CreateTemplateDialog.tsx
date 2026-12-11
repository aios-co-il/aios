import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TemplateBodyFields } from "./TemplateBodyFields";
import { TemplateHeaderFields } from "./TemplateHeaderFields";
import { TemplateNameFields } from "./TemplateNameFields";
import type { TemplateFormState } from "./useTemplateForm";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: TemplateFormState;
  creating: boolean;
  onCreate: () => void;
};

/** The dialog that sends a new template to Meta for review. */
export function CreateTemplateDialog({
  open,
  onOpenChange,
  state,
  creating,
  onCreate,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir="rtl"
        className="max-h-[90vh] max-w-2xl overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>יצירת תבנית WhatsApp</DialogTitle>
          <DialogDescription>
            התבנית תישלח ל־Meta לבדיקה. ניתן לשלוח אותה רק לאחר שהסטטוס משתנה
            ל״מאושרת״.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <TemplateNameFields state={state} />
          <TemplateHeaderFields state={state} />
          <TemplateBodyFields state={state} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            ביטול
          </Button>
          <Button disabled={!state.canCreate || creating} onClick={onCreate}>
            {creating && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
            שלח לאישור Meta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
