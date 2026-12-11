import { Sparkles } from "lucide-react";
import { AI_ENGINES } from "../../agentStepOptions";
import type { FlowAgentRow } from "./types";

/** Name, engine and the start of the personality and talent of the chosen agent. */
export function SelectedAgentSummary({ agent }: { agent: FlowAgentRow }) {
  return (
    <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-orange-500" />
        <span className="text-sm font-medium">{agent.name}</span>
      </div>
      <div className="text-xs text-muted-foreground space-y-1 text-right">
        <p>
          מנוע:{" "}
          {AI_ENGINES.find((e) => e.value === agent.engine)?.label ||
            agent.engine}
        </p>
        {agent.personality && <p>אופי: {agent.personality.slice(0, 60)}...</p>}
        {agent.talent && <p>טלנט: {agent.talent.slice(0, 60)}...</p>}
      </div>
    </div>
  );
}
