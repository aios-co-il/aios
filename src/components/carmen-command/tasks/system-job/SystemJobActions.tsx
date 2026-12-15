import { Loader2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Save, run-now (after a confirm) and cancel buttons of the job editor. */
export function SystemJobActions({
  onSave,
  saving,
  canSave,
  onRunNow,
  running,
  onCancel,
}: {
  onSave: () => void;
  saving: boolean;
  canSave: boolean;
  onRunNow: () => void;
  running: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={onSave} disabled={saving || !canSave}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        שמור
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          if (window.confirm("להריץ את משימת המערכת עכשיו?")) {
            onRunNow();
          }
        }}
        disabled={running}
      >
        <Play className="h-4 w-4" /> הרץ עכשיו
      </Button>
      <Button variant="ghost" onClick={onCancel}>
        ביטול
      </Button>
    </div>
  );
}
