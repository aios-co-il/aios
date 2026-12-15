import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Save } from "lucide-react";
import {
  type StoredCopyVariation,
  copyBlockLabel,
} from "@/components/marketing/departments/creative/copyVariations";
import { Textarea } from "@/components/ui/textarea";

/** Dialog that edits one copy variation's text. */
export function CopyVariationEditDialog({
  item,
  draft,
  saving,
  onDraftChange,
  onClose,
  onSave,
}: {
  item: StoredCopyVariation | null;
  draft: string;
  saving: boolean;
  onDraftChange: (value: string) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <Dialog
      open={!!item}
      onOpenChange={(open) => {
        if (!open && !saving) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle>
            עריכת {item ? copyBlockLabel(item) : "וריאציה"}
          </DialogTitle>
          <DialogDescription>
            נשמרת רק הווריאציה הזו. שאר הווריאציות במסמך לא משתנות.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          className="min-h-[240px] text-sm leading-relaxed"
          dir="rtl"
          placeholder="כותרת, גוף ו-CTA של הווריאציה הזו"
        />
        <DialogFooter className="gap-2 sm:flex-row-reverse sm:justify-start sm:space-x-reverse">
          <Button
            onClick={onSave}
            disabled={saving || !draft.trim()}
            className="gap-1.5"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            שמור וריאציה
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={saving}
          >
            ביטול
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
