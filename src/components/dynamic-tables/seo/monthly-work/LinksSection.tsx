import { Link2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { createLinkItem, type SeoLinkItem } from "@/lib/seoMonthlyWork";
import { LinkOpenButton } from "./LinkOpenButton";
import { RemoveRowButton } from "./RemoveRowButton";
import { WorkSectionCard } from "./WorkSectionCard";
import { removeById, replaceAt } from "./workListEdits";

/** Links built this month: URL (with an open button), anchor and note. */
export function LinksSection({
  items,
  onChange,
}: {
  items: Array<SeoLinkItem>;
  onChange: (next: Array<SeoLinkItem>) => void;
}) {
  return (
    <WorkSectionCard
      icon={<Link2 className="h-4 w-4" />}
      title="קישורים"
      count={items.length}
      addLabel="הוסף קישור"
      onAdd={() => onChange([...items, createLinkItem()])}
      description="קישורים שנבנו/הושגו החודש — כתובת, עוגן והערה."
      emptyText="עדיין אין קישורים לחודש הזה"
    >
      {items.map((item, idx) => {
        function update(patch: Partial<SeoLinkItem>) {
          onChange(replaceAt(items, idx, { ...item, ...patch }));
        }
        return (
          <div
            key={item.id}
            className="grid gap-2 rounded-md border p-2 md:grid-cols-[1.4fr_1fr_1fr_auto]"
          >
            <div className="flex gap-2">
              <Input
                className="h-8 min-w-0 text-sm"
                dir="ltr"
                placeholder="https://..."
                value={item.url}
                onChange={(e) => update({ url: e.target.value })}
              />
              <LinkOpenButton url={item.url} />
            </div>
            <Input
              className="h-8 text-sm"
              placeholder="טקסט עוגן"
              value={item.anchor || ""}
              onChange={(e) => update({ anchor: e.target.value })}
            />
            <Input
              className="h-8 text-sm"
              placeholder="הערה (אופציונלי)"
              value={item.notes || ""}
              onChange={(e) => update({ notes: e.target.value })}
            />
            <RemoveRowButton
              onClick={() => onChange(removeById(items, item.id))}
            />
          </div>
        );
      })}
    </WorkSectionCard>
  );
}
