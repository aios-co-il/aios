import { Button } from "@/components/ui/button";

/** Save, cancel and, when the row can be removed, the delete or revert button. */
export function PersonaEditorActions({
  canSave,
  busy,
  deleteLabel,
  onDelete,
  onCancel,
}: {
  canSave: boolean;
  busy: boolean;
  deleteLabel: string;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={!canSave}>
        שמירה
      </Button>
      <Button type="button" variant="ghost" onClick={onCancel}>
        ביטול
      </Button>
      {onDelete && (
        <Button
          type="button"
          variant="ghost"
          className="text-destructive"
          disabled={busy}
          onClick={onDelete}
        >
          {deleteLabel}
        </Button>
      )}
    </div>
  );
}
