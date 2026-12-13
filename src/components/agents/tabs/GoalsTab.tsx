import { useState } from "react";
import { useAgentGoals, useAgentGoalMutations } from "@/hooks/useAgentGoals";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Target } from "lucide-react";
import { GoalCard } from "./goals/GoalCard";
import { GoalDialog } from "./goals/GoalDialog";

/** The agent's goals: filter by status, create, and change or delete each. */
export function GoalsTab({ agentId }: { agentId: string }) {
  const { data: goals = [], isLoading } = useAgentGoals(agentId);
  const { create, update, remove } = useAgentGoalMutations(agentId);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<string>("all");

  const filtered =
    filter === "all" ? goals : goals.filter((g) => g.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Target className="h-5 w-5 text-primary" />
        <h3 className="font-semibold">מטרות הסוכן</h3>
        <div className="flex-1" />
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-32 h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">הכל</SelectItem>
            <SelectItem value="active">פעילות</SelectItem>
            <SelectItem value="paused">מושהות</SelectItem>
            <SelectItem value="done">הושלמו</SelectItem>
          </SelectContent>
        </Select>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 me-1" /> מטרה חדשה
            </Button>
          </DialogTrigger>
          <GoalDialog
            onSubmit={async (input) => {
              await create.mutateAsync(input);
              setOpen(false);
            }}
            submitting={create.isPending}
          />
        </Dialog>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">טוען...</p>}

      <div className="grid gap-2">
        {filtered.map((g) => (
          <GoalCard
            key={g.id}
            g={g}
            onStatus={(status) => update.mutate({ id: g.id, status })}
            onRemove={() => remove.mutate(g.id)}
          />
        ))}
        {!isLoading && filtered.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">
            אין מטרות. צור את הראשונה
          </p>
        )}
      </div>
    </div>
  );
}
