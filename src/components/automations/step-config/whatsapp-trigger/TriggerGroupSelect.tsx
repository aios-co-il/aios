import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TriggerGroupRow } from "./types";

/** Picks the one group whose messages start the flow. */
export function TriggerGroupSelect({
  groups,
  value,
  onChange,
}: {
  groups: Array<TriggerGroupRow> | undefined;
  value: string;
  onChange: (groupId: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-right block">בחר קבוצה</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="text-right">
          <SelectValue placeholder="בחר קבוצה..." />
        </SelectTrigger>
        <SelectContent>
          {(groups || []).map((g) => (
            <SelectItem key={g.id} value={g.id}>
              {g.group_name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
