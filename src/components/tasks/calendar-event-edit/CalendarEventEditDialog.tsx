import { Calendar, ListTodo } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { DeleteEventButton } from "./DeleteEventButton";
import { EventFields } from "./EventFields";
import { createTaskFromEvent, saveEvent } from "./eventActions";
import type { CalendarEventEditDialogProps } from "./eventEditTypes";
import { useEventForm } from "./useEventForm";

/** Edits a Google calendar event (title, description, times), deletes it, or turns it into a task. */
export function CalendarEventEditDialog({
  event,
  open,
  onOpenChange,
  onSave,
  onDelete,
  onCreateTask,
  isLoading,
}: CalendarEventEditDialogProps) {
  const form = useEventForm(event);

  if (!event) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            עריכת אירוע יומן
          </DialogTitle>
        </DialogHeader>

        <EventFields form={form} />

        <DialogFooter className="flex justify-between sm:justify-between">
          <div className="flex gap-2">
            <DeleteEventButton onConfirm={() => onDelete(event.id)} />

            {onCreateTask && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={() =>
                  createTaskFromEvent(event, form, onCreateTask, onOpenChange)
                }
              >
                <ListTodo className="h-4 w-4" />
                צור משימה
              </Button>
            )}
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              ביטול
            </Button>
            <Button
              onClick={() => saveEvent(event, form, onSave)}
              disabled={isLoading}
            >
              {isLoading ? "שומר..." : "שמור"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
