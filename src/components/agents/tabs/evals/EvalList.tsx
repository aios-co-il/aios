import { readEvalDataset } from "./evalDataset";
import type { Tables } from "../../../../integrations/supabase/types";
import { Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/** One card per eval, with run and delete buttons, or the empty state. */
export function EvalList({
  evals,
  onRun,
  running,
  onRemove,
}: {
  evals: Array<Tables<"agent_evals">> | undefined;
  onRun: (id: string) => void;
  running: boolean;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      {(evals ?? []).map((e) => (
        <Card key={e.id} className="p-3 flex items-center gap-3">
          <div className="flex-1">
            <div className="font-medium">{e.name}</div>
            <div className="text-xs text-muted-foreground">
              {readEvalDataset(e.dataset).length} מקרים • סף {e.pass_threshold}
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onRun(e.id)}
            disabled={running}
          >
            <Play className="h-3 w-3 me-1" />
            הרץ
          </Button>
          <Button size="icon" variant="ghost" onClick={() => onRemove(e.id)}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </Card>
      ))}
      {!evals?.length && (
        <p className="text-sm text-muted-foreground text-center py-4">
          אין Evals.
        </p>
      )}
    </div>
  );
}
