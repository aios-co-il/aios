import { readActionDetails } from "./actionDetails";
import type { Tables } from "../../../../integrations/supabase/types";
import { Activity } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { STEP_ICON } from "./runMeta";

/** One logged step: kind, tool, timing, thought, input, observation, error. */
export function RunStepCard({ s }: { s: Tables<"agent_action_log"> }) {
  const details = readActionDetails(s.action_details);
  const Icon = STEP_ICON[s.step_kind ?? ""] ?? Activity;

  return (
    <Card className="p-3">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="h-4 w-4 text-primary" />
        <Badge variant="outline">צעד {s.step_index}</Badge>
        <Badge variant="secondary">{s.step_kind}</Badge>
        {details.tool_name && (
          <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
            {details.tool_name}
          </code>
        )}
        {s.status === "error" && <Badge variant="destructive">שגיאה</Badge>}
        <span className="text-[10px] text-muted-foreground mr-auto">
          {s.duration_ms ? `${s.duration_ms}ms` : ""}
          {s.tokens_in ? ` · ${s.tokens_in}↓${s.tokens_out ?? 0}↑` : ""}
        </span>
      </div>
      {s.thought && (
        <div className="text-sm bg-muted/50 p-2 rounded mb-2 whitespace-pre-wrap">
          💭 {s.thought}
        </div>
      )}
      {!!details.tool_input && (
        <pre className="text-[10px] bg-muted p-2 rounded overflow-x-auto mb-2">
          {JSON.stringify(details.tool_input, null, 2)}
        </pre>
      )}
      {s.observation && (
        <pre className="text-[10px] bg-emerald-500/5 border border-emerald-500/20 p-2 rounded overflow-x-auto">
          {typeof s.observation === "string"
            ? s.observation
            : JSON.stringify(s.observation, null, 2)}
        </pre>
      )}
      {s.error_message && (
        <div className="text-xs text-destructive mt-1">
          ⚠️ {s.error_message}
        </div>
      )}
    </Card>
  );
}
