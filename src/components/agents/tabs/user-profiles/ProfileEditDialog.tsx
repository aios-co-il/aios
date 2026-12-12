import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import type { ProfileDraft } from "./useUserProfiles";

/** The new/edit profile dialog: phone (new only), name and JSON profile. */
export function ProfileEditDialog({
  editing,
  creating,
  onChange,
  onClose,
  onSave,
  saving,
}: {
  editing: ProfileDraft | null;
  creating: boolean;
  onChange: (d: ProfileDraft) => void;
  onClose: () => void;
  onSave: (d: ProfileDraft) => void;
  saving: boolean;
}) {
  return (
    <Dialog
      open={!!editing}
      onOpenChange={(o) => {
        if (!o) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{creating ? "פרופיל חדש" : "עריכת פרופיל"}</DialogTitle>
        </DialogHeader>
        {editing && (
          <div className="space-y-3">
            <div>
              <Label>טלפון</Label>
              <Input
                dir="ltr"
                value={editing.contact_phone}
                onChange={(e) =>
                  onChange({ ...editing, contact_phone: e.target.value })
                }
                disabled={!creating}
              />
            </div>
            <div>
              <Label>שם תצוגה</Label>
              <Input
                value={editing.display_name || ""}
                onChange={(e) =>
                  onChange({ ...editing, display_name: e.target.value })
                }
              />
            </div>
            <div>
              <Label>
                פרופיל (JSON) – traits / preferences / communication_style /
                notes
              </Label>
              <Textarea
                dir="ltr"
                rows={12}
                className="font-mono text-xs"
                value={editing.profile}
                onChange={(e) =>
                  onChange({ ...editing, profile: e.target.value })
                }
              />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            ביטול
          </Button>
          <Button
            onClick={() => {
              if (!editing) {
                return;
              }
              try {
                JSON.parse(editing.profile || "{}");
              } catch {
                toast.error("JSON לא תקין");
                return;
              }
              onSave(editing);
            }}
            disabled={saving || !editing?.contact_phone}
          >
            שמור
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
