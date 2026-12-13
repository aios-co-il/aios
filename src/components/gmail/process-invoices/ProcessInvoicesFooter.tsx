import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";

/** Close button and the save button with the number of rows ready to save. */
export function ProcessInvoicesFooter({
  readyCount,
  saving,
  onClose,
  onSave,
}: {
  readyCount: number;
  saving: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <DialogFooter className="gap-2">
      <Button variant="outline" onClick={onClose}>
        סגור
      </Button>
      <Button onClick={onSave} disabled={saving || readyCount === 0}>
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin me-2" />
        ) : (
          <Check className="h-4 w-4 me-2" />
        )}
        שמור {readyCount} חשבוניות
      </Button>
    </DialogFooter>
  );
}
