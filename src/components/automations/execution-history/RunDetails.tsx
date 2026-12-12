import { FlowStepCard } from "./FlowStepCard";
import { PayloadSummary } from "./PayloadSummary";
import type { AutomationLog, RunPayload, RunResponse } from "./types";

interface RunDetailsProps {
  log: AutomationLog;
  response: RunResponse | null;
  isFlow: boolean;
}

/** An expanded run: error, payload, flow steps, agent summary or raw response. */
export function RunDetails({ log, response, isFlow }: RunDetailsProps) {
  const payload = log.payload as RunPayload | null;
  const flowSteps = response?.steps || [];
  const agentOutput = response?.agent_output;
  return (
    <div className="px-3 pb-3 space-y-3">
      {log.error_message && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 p-2">
          <p className="text-xs text-destructive font-medium">שגיאה:</p>
          <p className="text-xs text-destructive mt-0.5">{log.error_message}</p>
        </div>
      )}
      {payload && <PayloadSummary payload={payload} />}
      {isFlow && flowSteps.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">שלבים:</p>
          {flowSteps.map((step, idx) => (
            <FlowStepCard key={idx} step={step} />
          ))}
        </div>
      )}
      {agentOutput && !flowSteps.some((s) => s.action_type === "agent") && (
        <div className="rounded-md bg-muted p-2">
          <p className="text-xs font-medium text-muted-foreground mb-1">
            תוצאת סוכן AI:
          </p>
          <p className="text-xs whitespace-pre-wrap">{agentOutput}</p>
        </div>
      )}
      {!isFlow && response && !log.error_message && (
        <div className="rounded-md bg-muted/50 p-2">
          <p className="text-xs font-medium text-muted-foreground mb-1">
            תגובה:
          </p>
          <pre
            className="text-[10px] overflow-auto max-h-32 whitespace-pre-wrap"
            dir="ltr"
          >
            {JSON.stringify(response, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
