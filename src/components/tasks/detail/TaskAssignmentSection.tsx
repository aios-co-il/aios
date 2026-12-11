import { Bell, Link2, Repeat } from "lucide-react";

import { cn } from "@/lib/utils";

import { TaskRecurrenceFields } from "../TaskRecurrenceFields";
import { TaskReminderField } from "../TaskReminderField";
import { TaskAssigneeRows } from "./TaskAssigneeRows";
import { TaskCollaboratorsRow } from "./TaskCollaboratorsRow";
import { FRAME, type TaskDetailTask } from "./taskDetailModel";
import type { TaskDetailState } from "./useTaskDetail";

interface TaskAssignmentSectionProps {
  detail: TaskDetailState;
  task: TaskDetailTask;
  onViewLead: () => void;
}

/** Who the task belongs to, its recurrence and the assignee's own reminder. */
export function TaskAssignmentSection({
  detail,
  task,
  onViewLead,
}: TaskAssignmentSectionProps) {
  const { form, userCampaignerId } = detail;
  return (
    <section className={cn(FRAME, "space-y-0 p-2.5 shrink-0")}>
      <div className="flex items-center gap-1.5 text-xs font-medium mb-1 pb-1.5">
        <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
        שיוך
      </div>
      <TaskAssigneeRows detail={detail} onViewLead={onViewLead} />
      <TaskCollaboratorsRow detail={detail} task={task} />
      <div className="py-1.5 border-t space-y-2">
        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <Repeat className="h-3 w-3" />
          חזרה קבועה
        </div>
        <TaskRecurrenceFields
          compact
          value={form.recurrence}
          onChange={detail.handleRecurrenceChange}
        />
      </div>
      {Boolean(
        userCampaignerId && form.assignedCampaignerId === userCampaignerId,
      ) && (
        <div className="flex items-center gap-2 py-1.5 border-t">
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium shrink-0">
            <input
              type="checkbox"
              checked={form.selfReminderEnabled}
              onChange={(event) =>
                form.setSelfReminderEnabled(event.target.checked)
              }
              className="h-3.5 w-3.5 rounded border-input"
            />
            <Bell className="h-3 w-3 text-muted-foreground" />
            הזכר לי
          </label>
          {form.selfReminderEnabled && (
            <TaskReminderField
              value={form.selfReminderAt}
              onChange={form.setSelfReminderAt}
              defaultTime={form.dueTime || undefined}
              className="flex-1 min-w-0"
              inputClassName="h-7 bg-card text-xs"
            />
          )}
        </div>
      )}
    </section>
  );
}
