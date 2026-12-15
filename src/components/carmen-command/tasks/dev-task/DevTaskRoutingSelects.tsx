import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DEV_AGENTS, DEV_PRIORITIES } from "./devTaskApi";

/** Development agent and priority pickers of a new dev task. */
export function DevTaskRoutingSelects({
  agent,
  onAgentChange,
  priority,
  onPriorityChange,
}: {
  agent: string;
  onAgentChange: (agent: string) => void;
  priority: string;
  onPriorityChange: (priority: string) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Select value={agent} onValueChange={onAgentChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="z-[120]">
          {DEV_AGENTS.map((a) => (
            <SelectItem key={a.value} value={a.value}>
              סוכן פיתוח: {a.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={priority} onValueChange={onPriorityChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="z-[120]">
          {DEV_PRIORITIES.map(([v, l]) => (
            <SelectItem key={v} value={v}>
              עדיפות: {l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
