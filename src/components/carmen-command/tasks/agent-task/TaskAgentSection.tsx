import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BrainSelector } from "@/components/agents/BrainSelector";
import { MODES } from "./agentTaskFields";
import type { AgentTaskFormState } from "./useAgentTaskForm";

/** Who runs the task, and an optional engine of its own. */
export function TaskAgentSection({ form }: { form: AgentTaskFormState }) {
  const {
    agents,
    agentId,
    setAgentId,
    customEngine,
    setCustomEngine,
    engine,
    setEngine,
    mode,
    setMode,
  } = form;

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <Label>מי מבצע</Label>
      <div className="grid gap-2 sm:grid-cols-2">
        <Select value={agentId} onValueChange={setAgentId}>
          <SelectTrigger>
            <SelectValue placeholder="בחרו סוכן" />
          </SelectTrigger>
          <SelectContent className="z-[120]">
            {agents.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={mode} onValueChange={setMode}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="z-[120]">
            {MODES.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                מומחיות: {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm">מנוע מיוחד למשימה הזו</span>
        <Switch checked={customEngine} onCheckedChange={setCustomEngine} />
      </div>
      {customEngine ? (
        <BrainSelector value={engine} onChange={setEngine} />
      ) : (
        <p className="text-xs text-muted-foreground">
          המשימה תרוץ על המנוע של הסוכן שנבחר.
        </p>
      )}
    </div>
  );
}
