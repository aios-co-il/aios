import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Play } from "lucide-react";
import { useRunSupervisor } from "./useRunSupervisor";

/** Goal input and the run button; it needs a goal and at least one child. */
export function RunSupervisorCard({
  agentId,
  tenantId,
  hasChildren,
}: {
  agentId: string;
  tenantId: string | null;
  hasChildren: boolean;
}) {
  const [goal, setGoal] = useState("");
  const runSupervisor = useRunSupervisor(agentId, tenantId);

  return (
    <Card className="p-4 space-y-2 border-amber-500/30 bg-amber-500/5">
      <div className="font-medium">🚀 הרץ Supervisor</div>
      <Input
        placeholder="מטרה (לדוגמה: נתח את ביצועי הלקוחות השבוע)"
        value={goal}
        onChange={(e) => setGoal(e.target.value)}
      />
      <Button
        onClick={() => runSupervisor.mutate(goal)}
        disabled={!goal || !hasChildren || runSupervisor.isPending}
      >
        <Play className="h-4 w-4 me-1" />
        {runSupervisor.isPending ? "רץ…" : "הפעל"}
      </Button>
    </Card>
  );
}
