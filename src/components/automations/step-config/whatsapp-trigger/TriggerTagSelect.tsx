import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Picks the chat tag a contact must carry for the flow to start. */
export function TriggerTagSelect({
  tags,
  value,
  onChange,
}: {
  tags: Array<{ id: string; name: string; color: string }> | undefined;
  value: string;
  onChange: (tagId: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-right block">בחר טאג</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="text-right">
          <SelectValue placeholder="בחר טאג..." />
        </SelectTrigger>
        <SelectContent>
          {(tags || []).map((t) => (
            <SelectItem key={t.id} value={t.id}>
              <span className="flex items-center gap-2">
                <span
                  className="inline-block w-3 h-3 rounded-full"
                  style={{ backgroundColor: t.color }}
                />
                {t.name}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
