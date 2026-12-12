import { useState } from "react";
import { Activity } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useAgentRunSteps } from "./agentReadQueries";
import { useAgentRuns, useReplayRun } from "./runs/useAgentRuns";
import { RunListItem } from "./runs/RunListItem";
import { RunStepCard } from "./runs/RunStepCard";

/** The agent's latest runs, and the logged steps of the selected run. */
export function RunsTab({ agent }: { agent: any }) {
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const { tenantId } = useCurrentTenant();
  const replay = useReplayRun(agent.id, tenantId);
  const { data: runs = [] } = useAgentRuns(agent.id);
  const { data: steps = [] } = useAgentRunSteps(selectedRunId);

  return (
    // Content-height layout: stacks (list above detail) until the container is
    // wide enough, so it fits embedded panels without viewport-height nesting.
    <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-4 items-start">
      <Card className="p-2 overflow-hidden flex flex-col">
        <div className="flex items-center gap-2 px-2 py-1">
          <Activity className="h-4 w-4 text-primary" />
          <h3 className="font-semibold text-sm">ריצות אחרונות</h3>
          <Badge variant="outline">{runs.length}</Badge>
        </div>
        <div className="mt-2 max-h-[40vh] xl:max-h-[65vh] overflow-y-auto">
          <div className="space-y-1">
            {runs.length === 0 && (
              <div className="text-xs text-muted-foreground p-3 text-center">
                עדיין אין ריצות. הפעל את הסוכן דרך run-ai-agent-v2.
              </div>
            )}
            {runs.map((r: any) => (
              <RunListItem
                key={r.id}
                r={r}
                selected={selectedRunId === r.id}
                onSelect={() => setSelectedRunId(r.id)}
                onReplay={() => replay.mutate(r.id)}
              />
            ))}
          </div>
        </div>
      </Card>

      <Card className="p-3 overflow-hidden flex flex-col">
        {!selectedRunId ? (
          <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
            בחר ריצה כדי לראות את הצעדים
          </div>
        ) : (
          <div className="max-h-[65vh] overflow-y-auto">
            <div className="space-y-2">
              {steps.length === 0 && (
                <div className="text-xs text-muted-foreground p-3 text-center">
                  אין צעדים מתועדים
                </div>
              )}
              {steps.map((s: any) => (
                <RunStepCard key={s.id} s={s} />
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
