import { Wrench } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ONSITE_KIND_LABELS,
  createOnsiteItem,
  type SeoOnsiteItem,
  type SeoOnsiteKind,
} from "@/lib/seoMonthlyWork";
import { RemoveRowButton } from "./RemoveRowButton";
import { WorkSectionCard } from "./WorkSectionCard";
import { removeById, replaceAt } from "./workListEdits";

/** On-site work: meta descriptions, titles and content fixes. */
export function OnsiteSection({
  items,
  onChange,
}: {
  items: Array<SeoOnsiteItem>;
  onChange: (next: Array<SeoOnsiteItem>) => void;
}) {
  return (
    <WorkSectionCard
      icon={<Wrench className="h-4 w-4" />}
      title="עבודה באתר"
      count={items.length}
      addLabel="הוסף"
      onAdd={() => onChange([...items, createOnsiteItem({ kind: "meta" })])}
      description="מטא־תיאורים, כותרות (H1/כותרות מאמרים באתר), ותיקוני תוכן פנימיים."
      emptyText="עדיין אין פריטי עבודה באתר לחודש הזה"
    >
      {items.map((item, idx) => {
        function update(patch: Partial<SeoOnsiteItem>) {
          onChange(replaceAt(items, idx, { ...item, ...patch }));
        }
        return (
          <div
            key={item.id}
            className="grid gap-2 rounded-md border p-2 md:grid-cols-[140px_1fr_1fr_auto]"
          >
            <Select
              value={item.kind}
              onValueChange={(v) => update({ kind: v as SeoOnsiteKind })}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ONSITE_KIND_LABELS) as Array<SeoOnsiteKind>).map(
                  (k) => (
                    <SelectItem key={k} value={k}>
                      {ONSITE_KIND_LABELS[k]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
            <Input
              className="h-8 text-sm"
              placeholder="מה שונה (למשל: כותרת עמוד שירותים)"
              value={item.title}
              onChange={(e) => update({ title: e.target.value })}
            />
            <Input
              className="h-8 text-sm"
              dir="ltr"
              placeholder="https://... (אופציונלי)"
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
