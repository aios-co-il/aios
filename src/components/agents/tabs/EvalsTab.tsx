import type { Tables } from "../../../integrations/supabase/types";
import { ClipboardCheck } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useAgentEvalLists, useEvalActions } from "./evals/useAgentEvals";
import { NewEvalDialog } from "./evals/NewEvalDialog";
import { EvalList } from "./evals/EvalList";
import { EvalRunsList } from "./evals/EvalRunsList";

/** The agent's quality evals: create, run, delete, and the latest runs. */
export function EvalsTab({
  agent,
}: {
  agent: Pick<Tables<"ai_agents">, "id">;
}) {
  const { tenantId } = useCurrentTenant();
  const { evals, runs } = useAgentEvalLists(agent.id);
  const { runEval, removeEval } = useEvalActions(agent.id, tenantId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5" />
          <h3 className="text-lg font-semibold">Evals — בדיקות איכות</h3>
        </div>
        <NewEvalDialog agentId={agent.id} tenantId={tenantId} />
      </div>

      <EvalList
        evals={evals}
        onRun={(id) => runEval.mutate(id)}
        running={runEval.isPending}
        onRemove={(id) => removeEval.mutate(id)}
      />

      <EvalRunsList runs={runs} />
    </div>
  );
}
