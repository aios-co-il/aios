import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GOAL_PRIORITIES, GOAL_STATUSES } from "./goalOptions";

/** Status and priority pickers of a saved goal. */
export function GoalStatusSelects({
  status,
  onStatusChange,
  priority,
  onPriorityChange,
}: {
  status: string;
  onStatusChange: (status: string) => void;
  priority: string;
  onPriorityChange: (priority: string) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Select value={status} onValueChange={onStatusChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="z-[120]">
          {GOAL_STATUSES.map((s) => (
            <SelectItem key={s.value} value={s.value}>
              סטטוס: {s.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={priority} onValueChange={onPriorityChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="z-[120]">
          {GOAL_PRIORITIES.map((p) => (
            <SelectItem key={p.value} value={p.value}>
              עדיפות: {p.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
