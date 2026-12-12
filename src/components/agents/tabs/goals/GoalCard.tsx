import type { AgentGoal } from "@/hooks/useAgentGoals";
import { Check, Pause, Play, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PRIORITY_COLORS, PRIORITY_LABELS, STATUS_LABELS } from "./goalMeta";

/** One goal with done / pause or resume / delete buttons. */
export function GoalCard({
  g,
  onStatus,
  onRemove,
}: {
  g: AgentGoal;
  onStatus: (status: "done" | "paused" | "active") => void;
  onRemove: () => void;
}) {
  return (
    <Card className="p-3">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-medium truncate">{g.title}</h4>
            <Badge
              variant={PRIORITY_COLORS[g.priority] as any}
              className="text-[10px] h-4"
            >
              {PRIORITY_LABELS[g.priority]}
            </Badge>
            <Badge variant="outline" className="text-[10px] h-4">
              {STATUS_LABELS[g.status]}
            </Badge>
            {g.target_date && (
              <span className="text-xs text-muted-foreground">
                יעד: {g.target_date}
              </span>
            )}
          </div>
          {g.description && (
            <p className="text-sm text-muted-foreground">{g.description}</p>
          )}
        </div>
        <div className="flex gap-1">
          {g.status !== "done" && (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onStatus("done")}
              title="סמן כהושלם"
            >
              <Check className="h-4 w-4" />
            </Button>
          )}
          {g.status === "active" ? (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onStatus("paused")}
              title="השהה"
            >
              <Pause className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onStatus("active")}
              title="הפעל"
            >
              <Play className="h-4 w-4" />
            </Button>
          )}
          <Button size="icon" variant="ghost" onClick={onRemove} title="מחק">
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
