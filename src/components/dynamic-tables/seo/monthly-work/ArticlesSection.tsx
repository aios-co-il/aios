import { FileText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { createArticleItem, type SeoArticleItem } from "@/lib/seoMonthlyWork";
import { RemoveRowButton } from "./RemoveRowButton";
import { WorkSectionCard } from "./WorkSectionCard";
import { removeById, replaceAt } from "./workListEdits";

/** Articles written this month: title, topic and published URL. */
export function ArticlesSection({
  items,
  onChange,
}: {
  items: Array<SeoArticleItem>;
  onChange: (next: Array<SeoArticleItem>) => void;
}) {
  return (
    <WorkSectionCard
      icon={<FileText className="h-4 w-4" />}
      title="מאמרים שכתבנו"
      count={items.length}
      addLabel="הוסף מאמר"
      onAdd={() => onChange([...items, createArticleItem()])}
      description="כותרת המאמר, נושא, וקישור לפרסום אם יש."
      emptyText="עדיין אין מאמרים רשומים לחודש הזה"
    >
      {items.map((item, idx) => {
        function update(patch: Partial<SeoArticleItem>) {
          onChange(replaceAt(items, idx, { ...item, ...patch }));
        }
        return (
          <div
            key={item.id}
            className="grid gap-2 rounded-md border p-2 md:grid-cols-[1.2fr_1fr_1.2fr_auto]"
          >
            <Input
              className="h-8 text-sm"
              placeholder="כותרת המאמר"
              value={item.title}
              onChange={(e) => update({ title: e.target.value })}
            />
            <Input
              className="h-8 text-sm"
              placeholder="נושא / פוקוס"
              value={item.topic}
              onChange={(e) => update({ topic: e.target.value })}
            />
            <Input
              className="h-8 text-sm"
              dir="ltr"
              placeholder="https://... קישור למאמר"
              value={item.url || ""}
              onChange={(e) => update({ url: e.target.value })}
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
