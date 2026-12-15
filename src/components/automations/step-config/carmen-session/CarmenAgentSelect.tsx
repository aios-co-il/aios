import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import type { CarmenFieldProps } from "./types";

interface CarmenAgentSelectProps extends CarmenFieldProps {
  agents: Array<{ id: string; name: string }> | undefined;
}

/** Picks the AI agent that runs the session. */
export function CarmenAgentSelect({
  agents,
  configuration,
  onConfigChange,
}: CarmenAgentSelectProps) {
  return (
    <div className="space-y-2">
      <Label className="text-right block font-semibold">סוכן AI</Label>
      {agents && agents.length > 0 ? (
        <Select
          value={configuration?.agent_id || ""}
          onValueChange={(v) => onConfigChange("agent_id", v)}
        >
          <SelectTrigger className="text-right">
            <SelectValue placeholder="בחר סוכן..." />
          </SelectTrigger>
          <SelectContent>
            {agents.map((agent) => (
              <SelectItem key={agent.id} value={agent.id}>
                {agent.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <div className="text-xs text-muted-foreground text-right p-2 border rounded-md bg-muted/30">
          אין סוכנים פעילים. צור סוכן AI במודול ה-AI.
        </div>
      )}
    </div>
  );
}
