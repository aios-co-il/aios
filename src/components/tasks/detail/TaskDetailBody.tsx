import { cn } from "@/lib/utils";

import { NotesWithAttachments } from "../NotesWithAttachments";
import { TaskChecklistSection } from "../TaskChecklistSection";
import { TaskAssignmentSection } from "./TaskAssignmentSection";
import { TaskDatesSection } from "./TaskDatesSection";
import { TaskDetailFooter, type TaskDetailActions } from "./TaskDetailFooter";
import { TaskDetailHeader } from "./TaskDetailHeader";
import type { TaskDetailTask } from "./taskDetailModel";
import { TaskUpdatesFeed } from "./TaskUpdatesFeed";
import type { TaskDetailState } from "./useTaskDetail";

interface TaskDetailBodyProps extends TaskDetailActions {
  detail: TaskDetailState;
  task: TaskDetailTask;
  isActive: boolean;
  onViewLead: () => void;
}

/** The task detail: header, assignment and notes side by side, files, dates and actions. */
export function TaskDetailBody(props: TaskDetailBodyProps) {
  const { detail, task } = props;
  const { isMobile, isPanel, form, tenantId } = detail;
  return (
    <div
      className={cn(
        "flex flex-col h-full min-h-0 overflow-hidden",
        isPanel && "bg-muted/20",
      )}
      dir="rtl"
    >
      <TaskDetailHeader detail={detail} isActive={props.isActive} />

      <div
        className={cn(
          "flex-1 min-h-0 overflow-y-auto overflow-x-hidden [scrollbar-width:thin] bg-muted/20 space-y-3",
          isMobile ? "p-2.5" : "p-4",
        )}
      >
        <div
          className={cn(
            "grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch",
            isPanel && "md:min-h-[min(58vh,520px)]",
          )}
        >
          <div className="md:col-start-1 flex flex-col gap-3 min-h-0">
            <TaskAssignmentSection
              detail={detail}
              task={task}
              onViewLead={props.onViewLead}
            />
            {task?.id && tenantId && (
              <TaskChecklistSection
                taskId={task.id}
                tenantId={tenantId}
                className="shrink-0"
              />
            )}
          </div>

          <div className="md:col-start-2 flex flex-col min-h-[280px] h-full">
            <NotesWithAttachments
              value={form.notes}
              onChange={form.setNotes}
              attachments={form.attachments}
              onAttachmentsChange={form.setAttachments}
              taskId={task?.id}
              variant="notes"
              rows={4}
              fillHeight
              notesLayout="updates-first"
              notesTitle="עדכונים"
              placeholder="כאן שמים הערות קבועות — לדוגמה: אין לפנות ללקוח ישירות, רק דרך איש הקשר..."
              notesWrapperClassName="h-full min-h-0"
              notesFooter={<TaskUpdatesFeed detail={detail} />}
            />
          </div>
        </div>

        <NotesWithAttachments
          value={form.notes}
          onChange={form.setNotes}
          attachments={form.attachments}
          onAttachmentsChange={form.setAttachments}
          taskId={task?.id}
          variant="files"
          thumbSize="lg"
        />

        <TaskDatesSection form={form} />
      </div>

      <TaskDetailFooter
        detail={detail}
        task={task}
        onOpenChange={props.onOpenChange}
        onDelete={props.onDelete}
        onMoveToBacklog={props.onMoveToBacklog}
      />
    </div>
  );
}
