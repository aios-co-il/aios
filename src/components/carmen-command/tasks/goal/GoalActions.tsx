import { Loader2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Create/save, run-iteration (autonomous goals only) and cancel buttons. */
export function GoalActions({
  isNew,
  onSave,
  saving,
  canIterate,
  onIterate,
  iterating,
  onCancel,
}: {
  isNew: boolean;
  onSave: () => void;
  saving: boolean;
  canIterate: boolean;
  onIterate: () => void;
  iterating: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={onSave} disabled={saving}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        {isNew ? "צור יעד" : "שמור"}
      </Button>
      {canIterate && (
        <Button variant="outline" onClick={onIterate} disabled={iterating}>
          <Play className="h-4 w-4" /> הרץ איטרציה עכשיו
        </Button>
      )}
      <Button variant="ghost" onClick={onCancel}>
        ביטול
      </Button>
    </div>
  );
}
