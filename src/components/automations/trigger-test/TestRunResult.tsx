import { CheckCircle2, ChevronDown, ChevronUp, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { ACTION_TYPE_LABELS } from "../FlowNode";
import type { StepResult, TestResult } from "./types";

function StepRow({ step, index }: { step: StepResult; index: number }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 text-xs rounded-lg px-3 py-2 border",
        step.success
          ? "bg-green-500/10 border-green-500/30"
          : "bg-destructive/10 border-destructive/30",
      )}
    >
      {step.success ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
      ) : (
        <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />
      )}
      <span className="font-medium">
        {ACTION_TYPE_LABELS[step.action_type || ""] ||
          step.action_type ||
          `צעד ${index + 1}`}
      </span>
      {step.error && (
        <span className="text-destructive truncate mr-auto">{step.error}</span>
      )}
    </div>
  );
}

interface TestRunResultProps {
  result: TestResult;
  /** Kept by the panel, so the raw view stays open across runs. */
  showRaw: boolean;
  onToggleRaw: () => void;
}

/** Outcome of a test run: status, error, steps, agent output and raw JSON. */
export function TestRunResult({
  result,
  showRaw,
  onToggleRaw,
}: TestRunResultProps) {
  return (
    <div className="space-y-3 border-t pt-4">
      <div className="flex items-center gap-2">
        {result.error ? (
          <>
            <XCircle className="h-5 w-5 text-destructive shrink-0" />
            <span className="text-sm font-medium text-destructive">נכשל</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
            <span className="text-sm font-medium text-green-600">הצליח</span>
          </>
        )}
      </div>
      {result.error && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 text-sm text-destructive">
          {result.error}
        </div>
      )}
      {result.steps && result.steps.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-muted-foreground">
            צעדים שהורצו:
          </p>
          {result.steps.map((step, i) => (
            <StepRow key={i} step={step} index={i} />
          ))}
        </div>
      )}
      {result.agent_output && (
        <div className="bg-orange-500/10 border border-orange-500/30 rounded-lg p-3">
          <p className="text-xs font-semibold text-orange-600 mb-1">
            פלט סוכן:
          </p>
          <p className="text-xs text-foreground whitespace-pre-wrap">
            {result.agent_output}
          </p>
        </div>
      )}
      <button
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        onClick={onToggleRaw}
      >
        {showRaw ? (
          <ChevronUp className="h-3 w-3" />
        ) : (
          <ChevronDown className="h-3 w-3" />
        )}
        תוצאה גולמית
      </button>
      {showRaw && (
        <pre
          className="text-[10px] bg-muted rounded-lg p-3 overflow-auto max-h-[200px] text-left"
          dir="ltr"
        >
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}
