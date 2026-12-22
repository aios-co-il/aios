/** One checklist item: done checkbox, title and delete button. */
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import type { ChecklistItem } from "./useChecklistItems";

export function ChecklistItemRow(props: {
  item: ChecklistItem;
  onToggle: (isDone: boolean) => void;
  onRemove: () => void;
}) {
  const { item } = props;
  return (
    <div className="flex items-center gap-2 rounded-md px-1 py-1 hover:bg-muted/40">
      <Checkbox
        checked={item.is_done}
        onCheckedChange={(checked) => props.onToggle(Boolean(checked))}
      />
      <span
        className={cn(
          "flex-1 text-sm",
          item.is_done && "line-through text-muted-foreground",
        )}
      >
        {item.title}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7 text-muted-foreground hover:text-destructive"
        onClick={props.onRemove}
        aria-label="מחק תת-משימה"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
