import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type When } from "./agentTaskFields";
import type { AgentTaskFormState } from "./useAgentTaskForm";
import { RecurringSchedulePicker } from "./RecurringSchedulePicker";

/** When the task runs: now, at a time, or on a schedule. */
export function TaskWhenSection({ form }: { form: AgentTaskFormState }) {
  const { when, setWhen, at, setAt } = form;

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <Label>מתי</Label>
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["now", "עכשיו (פעם אחת)"],
            ["at", "במועד מסוים"],
            ["recurring", "חוזרת"],
          ] as Array<[When, string]>
        ).map(([v, label]) => (
          <Button
            key={v}
            type="button"
            size="sm"
            variant={when === v ? "default" : "outline"}
            onClick={() => setWhen(v)}
          >
            {label}
          </Button>
        ))}
      </div>

      {when === "at" && (
        <Input
          type="datetime-local"
          value={at}
          onChange={(e) => setAt(e.target.value)}
          className="w-full sm:w-64"
        />
      )}

      <RecurringSchedulePicker form={form} />
    </div>
  );
}
