import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import type { ContentPlanItem } from "../seoPayload";
import { ContentPlanItemCard } from "./ContentPlanItemCard";

interface Props {
  items: Array<ContentPlanItem>;
  setItems: (items: Array<ContentPlanItem>) => void;
}

/** The editable list of plan items with an "add item" button. */
export function ContentPlanItemList({ items, setItems }: Props) {
  /** Replace the fields of one item, keeping the rest of the list. */
  function patchItem(index: number, patch: Partial<ContentPlanItem>) {
    const next = [...items];
    next[index] = { ...next[index], ...patch };
    setItems(next);
  }

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <ContentPlanItemCard
          key={index}
          item={item}
          onChange={(patch) => patchItem(index, patch)}
          onDelete={() => setItems(items.filter((_, i) => i !== index))}
        />
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1"
        onClick={() =>
          setItems([
            ...items,
            {
              title: "",
              primaryKeyword: "",
              contentType: "article",
              priority: "medium",
            },
          ])
        }
      >
        <Plus className="h-3.5 w-3.5" />
        הוסף פריט
      </Button>
    </div>
  );
}
