import type { MouseEvent } from "react";
import { Play, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { RunDetails } from "./RunDetails";
import { RunSummary } from "./RunSummary";
import type { AutomationLog, RunResponse } from "./types";

interface RunRowProps {
  log: AutomationLog;
  isExpanded: boolean;
  isRerunning: boolean;
  onToggle: () => void;
  onRerun: (log: AutomationLog, e: MouseEvent) => void;
}

/** One logged run: a summary row that expands, plus its re-run button. */
export function RunRow({
  log,
  isExpanded,
  isRerunning,
  onToggle,
  onRerun,
}: RunRowProps) {
  const response = log.response as RunResponse | null;
  const flowSteps = response?.steps || [];
  const isFlow = response?.flow === true;
  return (
    <Collapsible open={isExpanded} onOpenChange={onToggle}>
      <div className="flex items-stretch">
        <CollapsibleTrigger asChild>
          <button className="flex-1 text-right p-3 hover:bg-muted/50 transition-colors">
            <RunSummary
              log={log}
              isFlow={isFlow}
              flowSteps={flowSteps}
              isExpanded={isExpanded}
            />
          </button>
        </CollapsibleTrigger>
        <Button
          variant="ghost"
          size="icon"
          className="h-auto w-9 shrink-0 rounded-none hover:bg-primary/10"
          disabled={isRerunning || !log.payload}
          onClick={(e) => onRerun(log, e)}
          title="הרץ מחדש עם אותם נתונים"
        >
          {isRerunning ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4 text-primary" />
          )}
        </Button>
      </div>
      <CollapsibleContent>
        <RunDetails log={log} response={response} isFlow={isFlow} />
      </CollapsibleContent>
    </Collapsible>
  );
}
