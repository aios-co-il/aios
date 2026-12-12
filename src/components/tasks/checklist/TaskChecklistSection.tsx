/** A task's sub-tasks: progress, the items, and a field to add more. */
import { useState } from "react";
import { CheckSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { AddChecklistItemForm } from "./AddChecklistItemForm";
import { ChecklistItemRow } from "./ChecklistItemRow";
import { useChecklistItems } from "./useChecklistItems";
import { useChecklistMutations } from "./useChecklistMutations";

interface TaskChecklistSectionProps {
  taskId: string;
  tenantId: string;
  className?: string;
}

export function TaskChecklistSection({
  taskId,
  tenantId,
  className,
}: TaskChecklistSectionProps) {
  const [draft, setDraft] = useState("");
  const { items, isLoading } = useChecklistItems(taskId);
  const { addItem, toggleItem, removeItem } = useChecklistMutations({
    taskId,
    tenantId,
    itemCount: items.length,
    onAdded: () => setDraft(""),
  });

  const doneCount = items.filter((item) => item.is_done).length;

  return (
    <section
      className={cn(
        "rounded-xl border border-border/60 bg-card shadow-elevation-1 p-3 space-y-2 text-right",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm font-medium">
          <CheckSquare className="h-4 w-4 text-muted-foreground" />
          תתי משימות
        </div>
        {items.length > 0 && (
          <span className="text-[11px] text-muted-foreground">
            {doneCount}/{items.length}
          </span>
        )}
      </div>

      <div className="space-y-1">
        {isLoading && (
          <p className="text-xs text-muted-foreground py-1">טוען...</p>
        )}
        {items.map((item) => (
          <ChecklistItemRow
            key={item.id}
            item={item}
            onToggle={(isDone) => toggleItem.mutate({ id: item.id, isDone })}
            onRemove={() => removeItem.mutate(item.id)}
          />
        ))}
        {!isLoading && items.length === 0 && (
          <p className="text-xs text-muted-foreground py-1">
            הוסף צ׳קליסט כמו גוגל אנליטיקס / Search Console / Tag Manager
          </p>
        )}
      </div>

      <AddChecklistItemForm
        draft={draft}
        onDraftChange={setDraft}
        adding={addItem.isPending}
        onAdd={(title) => addItem.mutate(title)}
      />
    </section>
  );
}
