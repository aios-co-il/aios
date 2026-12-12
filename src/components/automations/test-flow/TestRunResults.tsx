import { CheckCircle, XCircle } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { FlowTestResult } from "./types";

interface FlowRunStep {
  success?: boolean;
  step_type?: string;
  action_type?: string;
  error?: string;
}

/** Each step the run reported, with its success mark and error. */
function StepResults({ steps }: { steps: Array<FlowRunStep> }) {
  return (
    <div className="space-y-1 mt-1">
      {steps.map((step, si) => (
        <div key={si} className="text-xs flex items-center gap-1">
          {step.success ? (
            <CheckCircle className="h-3 w-3 text-green-600" />
          ) : (
            <XCircle className="h-3 w-3 text-destructive" />
          )}
          <span>
            {step.step_type === "agent"
              ? "סוכן AI"
              : step.action_type || step.step_type}
          </span>
          {step.error && (
            <span className="text-destructive">- {step.error}</span>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * The run's step list; a falsy number still renders as text, as the
 * `results && ...` expression this replaces did.
 */
function renderSteps(steps: unknown) {
  if (!steps) {
    return typeof steps === "number" ? steps : null;
  }
  return Array.isArray(steps) ? <StepResults steps={steps} /> : null;
}

/** One row per run: lead name, its error, and the steps it went through. */
export function TestRunResults({
  results,
}: {
  results: Array<FlowTestResult>;
}) {
  return (
    <div className="rounded-lg border p-3 space-y-2">
      <p className="text-sm font-medium">
        תוצאות הבדיקה ({results.filter((r) => r.success).length}/
        {results.length} הצליחו):
      </p>
      <ScrollArea className="max-h-[200px]">
        <div className="space-y-1.5">
          {results.map((result, idx) => {
            const steps = result.data?.results;
            return (
              <div
                key={idx}
                className="flex items-start gap-2 text-sm rounded-md bg-muted/50 p-2"
              >
                {result.success ? (
                  <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{result.leadName}</p>
                  {result.error && (
                    <p className="text-xs text-destructive mt-0.5">
                      {result.error}
                    </p>
                  )}
                  {renderSteps(steps)}
                </div>
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
