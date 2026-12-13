import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  NewTaskScheduleFields,
  type ScheduleType,
} from "./NewTaskScheduleFields";
import type { Database } from "@/integrations/supabase/types";

type AgentTaskInsert = Database["public"]["Tables"]["agent_tasks"]["Insert"];

/** Create a task for the agent: title, instructions and when it runs. */
export function NewTaskDialog({
  agentId,
  tenantId,
  onCreated,
}: {
  agentId: string;
  tenantId: string | null;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scheduleType, setScheduleType] = useState<ScheduleType>("immediate");
  const [scheduledAt, setScheduledAt] = useState("");
  const [cron, setCron] = useState("0 9 * * *");
  const [submitting, setSubmitting] = useState(false);

  /** Insert the task (a missing tenant or title does nothing). */
  async function submit() {
    if (!tenantId || !title.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      const payload: AgentTaskInsert = {
        tenant_id: tenantId,
        agent_id: agentId,
        title: title.trim(),
        description: description.trim() || null,
        schedule_type: scheduleType,
        status: scheduleType === "immediate" ? "pending" : "scheduled",
      };
      if (scheduleType === "scheduled" && scheduledAt) {
        payload.scheduled_at = new Date(scheduledAt).toISOString();
      }
      if (scheduleType === "recurring") {
        payload.cron_expression = cron;
      }

      const { error } = await supabase.from("agent_tasks").insert(payload);
      if (error) {
        throw error;
      }
      toast.success("המשימה נוצרה");
      onCreated();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>משימה חדשה לסוכן</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <div>
          <Label>כותרת</Label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="מה הסוכן צריך לעשות?"
          />
        </div>
        <div>
          <Label>הוראות מפורטות</Label>
          <Textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="פרט מה לבצע, על אילו לקוחות, איך לדווח..."
          />
        </div>
        <NewTaskScheduleFields
          scheduleType={scheduleType}
          onScheduleType={setScheduleType}
          scheduledAt={scheduledAt}
          onScheduledAt={setScheduledAt}
          cron={cron}
          onCron={setCron}
        />
        <Button
          onClick={submit}
          disabled={!title || submitting}
          className="w-full"
        >
          {submitting ? "יוצר..." : "צור משימה"}
        </Button>
      </div>
    </DialogContent>
  );
}
