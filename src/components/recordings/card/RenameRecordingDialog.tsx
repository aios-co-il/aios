import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { RenameRecording } from "./useRenameRecording";

interface RenameRecordingDialogProps {
  currentName: string | null;
  rename: RenameRecording;
}

/** Renames the recording; save is off while the name is empty or unchanged. */
export function RenameRecordingDialog({
  currentName,
  rename,
}: RenameRecordingDialogProps) {
  const trimmed = rename.value.trim();
  return (
    <Dialog open={rename.open} onOpenChange={rename.setOpen}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>שינוי שם ההקלטה</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void rename.save();
          }}
        >
          <Input
            value={rename.value}
            onChange={(event) => rename.setValue(event.target.value)}
            placeholder="שם ההקלטה"
            autoFocus
            maxLength={200}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => rename.setOpen(false)}
            >
              ביטול
            </Button>
            <Button
              type="submit"
              disabled={
                rename.isRenaming ||
                !trimmed ||
                trimmed === (currentName || "").trim()
              }
            >
              {rename.isRenaming && (
                <Loader2 className="h-4 w-4 ml-2 animate-spin" />
              )}
              שמור
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
