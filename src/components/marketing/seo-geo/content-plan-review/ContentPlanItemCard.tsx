import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Trash2 } from "lucide-react";
import type { ContentPlanItem } from "../seoPayload";

interface Props {
  item: ContentPlanItem;
  onChange: (patch: Partial<ContentPlanItem>) => void;
  onDelete: () => void;
}

/** One editable content-plan row: title, keyword, type, angle and delete. */
export function ContentPlanItemCard({ item, onChange, onDelete }: Props) {
  return (
    <Card className="flex flex-col gap-2 p-3 sm:grid sm:grid-cols-[1fr_120px]">
      <div className="space-y-2">
        <Input
          value={item.title ?? ""}
          placeholder="כותרת מאמר"
          onChange={(e) => onChange({ title: e.target.value })}
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Input
            value={item.primaryKeyword ?? ""}
            placeholder="ביטוי ראשי"
            dir="rtl"
            onChange={(e) => onChange({ primaryKeyword: e.target.value })}
          />
          <Input
            value={item.contentType ?? ""}
            placeholder="סוג (pillar/article…)"
            onChange={(e) => onChange({ contentType: e.target.value })}
          />
        </div>
        <Textarea
          className="min-h-14 text-xs"
          value={item.angle ?? ""}
          placeholder="זווית / GEO"
          onChange={(e) => onChange({ angle: e.target.value })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="self-end"
          onClick={onDelete}
        >
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
        <Badge variant="secondary">{item.priority ?? "medium"}</Badge>
      </div>
    </Card>
  );
}
