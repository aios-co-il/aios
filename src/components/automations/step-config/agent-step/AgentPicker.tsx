import { Bot, Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FlowAgentRow } from "./types";

/** Picks one of the tenant's agents, or says there are none yet. */
export function AgentPicker({
  agents,
  isLoading,
  value,
  onChange,
}: {
  agents: Array<FlowAgentRow> | undefined;
  isLoading: boolean;
  value: string;
  onChange: (agentId: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-right block">בחר סוכן AI</Label>
      {isLoading ? (
        <div className="flex items-center justify-center py-2">
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      ) : agents && agents.length > 0 ? (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="text-right">
            <SelectValue placeholder="בחר סוכן..." />
          </SelectTrigger>
          <SelectContent>
            {agents.map((agent) => (
              <SelectItem key={agent.id} value={agent.id}>
                <div className="flex items-center gap-2">
                  <Bot className="h-3.5 w-3.5 text-orange-500" />
                  {agent.name}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <div className="rounded-lg border border-dashed p-3 text-center">
          <Bot className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">אין סוכנים עדיין.</p>
          <p className="text-xs text-muted-foreground mt-1">
            צור סוכן AI חדש כדי להתחיל.
          </p>
        </div>
      )}
    </div>
  );
}
