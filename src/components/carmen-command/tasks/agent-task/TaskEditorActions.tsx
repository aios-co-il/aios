import { Loader2, Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AgentTaskFormState } from "./useAgentTaskForm";

/** Save, save-and-run, cancel and delete. */
export function TaskEditorActions({
  form,
  save,
  remove,
  onDone,
}: {
  form: AgentTaskFormState;
  save: { mutate: (opts: { runNow?: boolean }) => void; isPending: boolean };
  remove: { mutate: () => void; isPending: boolean };
  onDone: () => void;
}) {
  const { when, enabled, isNew } = form;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={() => save.mutate({})} disabled={save.isPending}>
        {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        {isNew ? (when === "now" ? "צור והפעל" : "צור משימה") : "שמור"}
      </Button>
      {!isNew && (
        <Button
          variant="outline"
          onClick={() => save.mutate({ runNow: true })}
          disabled={save.isPending || !enabled}
        >
          <Play className="h-4 w-4" /> שמור והרץ עכשיו
        </Button>
      )}
      <Button variant="ghost" onClick={onDone}>
        ביטול
      </Button>
      {!isNew && (
        <Button
          variant="ghost"
          className="ms-auto text-destructive"
          onClick={() => {
            if (window.confirm("למחוק את המשימה?")) {
              remove.mutate();
            }
          }}
          disabled={remove.isPending}
        >
          <Trash2 className="h-4 w-4" /> מחיקה
        </Button>
      )}
    </div>
  );
}
