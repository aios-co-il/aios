import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DevTaskBriefFields } from "./DevTaskBriefFields";
import { DevTaskRoutingSelects } from "./DevTaskRoutingSelects";
import { useCreateDevTask } from "./useCreateDevTask";

/** Form that saves a new dev task as a draft awaiting approval. */
export function DevTaskForm({
  tenantId,
  onDone,
}: {
  tenantId: string | null;
  onDone: () => void;
}) {
  const form = useCreateDevTask(tenantId, onDone);
  return (
    <div className="space-y-4" dir="rtl">
      <DevTaskBriefFields fields={form.fields} setters={form.setters} />
      <DevTaskRoutingSelects
        agent={form.agent}
        onAgentChange={form.setAgent}
        priority={form.priority}
        onPriorityChange={form.setPriority}
      />
      <p className="text-xs text-muted-foreground">
        משימה חדשה נשמרת כטיוטה. שליחה לסוכן הפיתוח רק אחרי אישור.
      </p>
      <div className="flex gap-2">
        <Button
          onClick={() => form.create.mutate()}
          disabled={form.create.isPending}
        >
          {form.create.isPending && (
            <Loader2 className="h-4 w-4 animate-spin" />
          )}
          צור משימת פיתוח
        </Button>
        <Button variant="ghost" onClick={onDone}>
          ביטול
        </Button>
      </div>
    </div>
  );
}
