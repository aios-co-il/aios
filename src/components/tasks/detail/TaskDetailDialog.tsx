import { useState } from "react";

import { EditLeadDialog } from "@/components/forms/EditLeadDialog";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import { TaskDetailBody } from "./TaskDetailBody";
import type { TaskDetailActions } from "./TaskDetailFooter";
import type { TaskDetailTask } from "./taskDetailModel";
import { useTaskDetail } from "./useTaskDetail";

interface TaskDetailDialogProps extends TaskDetailActions {
  task: TaskDetailTask | null;
  open: boolean;
  /** Inline pane (tasks chat view) instead of a modal dialog. */
  variant?: "dialog" | "panel";
}

/** Views and edits one task, as a modal dialog or an inline panel. */
export function TaskDetailDialog({
  task,
  open,
  onOpenChange,
  onDelete,
  onMoveToBacklog,
  variant = "dialog",
}: TaskDetailDialogProps) {
  const isPanel = variant === "panel";
  const isActive = isPanel ? !!task?.id : open;
  const detail = useTaskDetail({ task, isActive, isPanel, onOpenChange });
  const [viewLeadOpen, setViewLeadOpen] = useState(false);

  if (!task) {
    if (isPanel) {
      return (
        <div className="flex-1 flex items-center justify-center p-8 text-center text-muted-foreground text-sm bg-muted/20">
          בחר משימה מהרשימה כדי לראות פרטים, דחיפות ועדכונים
        </div>
      );
    }
    return null;
  }

  const body = (
    <TaskDetailBody
      detail={detail}
      task={task}
      isActive={isActive}
      onViewLead={() => setViewLeadOpen(true)}
      onOpenChange={onOpenChange}
      onDelete={onDelete}
      onMoveToBacklog={onMoveToBacklog}
    />
  );

  return (
    <>
      {isPanel ? (
        body
      ) : (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent
            dir="rtl"
            className={cn(
              "flex flex-col gap-0 !block p-0 overflow-hidden",
              detail.isMobile
                ? "left-0 top-0 h-[100dvh] max-h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 rounded-none sm:rounded-none"
                : "max-w-4xl h-[90vh]",
            )}
          >
            {body}
          </DialogContent>
        </Dialog>
      )}
      {detail.fullLeadData && (
        <EditLeadDialog
          lead={detail.fullLeadData}
          open={viewLeadOpen}
          onOpenChange={setViewLeadOpen}
        />
      )}
    </>
  );
}
