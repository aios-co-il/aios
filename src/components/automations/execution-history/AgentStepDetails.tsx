import type { FlowStepResult } from "./types";

/** An agent step's output, error and the command it was sent. */
export function AgentStepDetails({ step }: { step: FlowStepResult }) {
  const stepOutput = step.response?.output || step.response?.message;
  return (
    <>
      {stepOutput && (
        <div className="mt-1.5 rounded bg-muted p-2">
          <p className="text-[10px] font-medium text-muted-foreground mb-0.5">
            תוצאת הסוכן:
          </p>
          <p className="whitespace-pre-wrap break-words text-xs leading-relaxed">
            {stepOutput}
          </p>
        </div>
      )}
      {!step.success && step.error && (
        <div className="mt-1.5 rounded bg-destructive/10 p-2">
          <p className="text-[10px] font-medium text-destructive mb-0.5">
            שגיאת סוכן:
          </p>
          <p className="whitespace-pre-wrap break-words text-xs text-destructive">
            {step.error}
          </p>
        </div>
      )}
      {step.response?.command_text && (
        <div className="mt-1 rounded bg-muted/50 p-1.5">
          <p className="text-[10px] text-muted-foreground">
            פקודה: {step.response.command_text}
          </p>
        </div>
      )}
    </>
  );
}
