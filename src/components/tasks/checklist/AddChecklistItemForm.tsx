/** The new-item input; submits the trimmed title, never an empty one. */
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AddChecklistItemForm(props: {
  draft: string;
  onDraftChange: (draft: string) => void;
  adding: boolean;
  onAdd: (title: string) => void;
}) {
  const { draft } = props;
  return (
    <form
      className="flex gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        const title = draft.trim();
        if (!title) {
          return;
        }
        props.onAdd(title);
      }}
    >
      <Input
        value={draft}
        onChange={(event) => props.onDraftChange(event.target.value)}
        placeholder="תת-משימה חדשה..."
        className="h-8 text-xs"
      />
      <Button
        type="submit"
        size="icon"
        className="h-8 w-8 shrink-0"
        disabled={!draft.trim() || props.adding}
        aria-label="הוסף תת-משימה"
      >
        <Plus className="h-4 w-4" />
      </Button>
    </form>
  );
}
