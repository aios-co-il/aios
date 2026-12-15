import { format } from "date-fns";
import { he } from "date-fns/locale";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import type { BoardActions } from "./useBoardActions";
import type { BoardMutations } from "./useBoardMutations";
import type { WeeklyBoardData } from "./useWeeklyTaskBoard";

interface QuickAddSlotDialogProps {
  board: WeeklyBoardData;
  mutations: BoardMutations;
  actions: BoardActions;
}

/** Adds a task to the time slot the user double-clicked. */
export function QuickAddSlotDialog({
  board,
  mutations,
  actions,
}: QuickAddSlotDialogProps) {
  const { quickAddSlot, quickAddTitle } = board;
  return (
    <Dialog
      open={!!quickAddSlot}
      onOpenChange={(open) => !open && board.setQuickAddSlot(null)}
    >
      <DialogContent dir="rtl" className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="text-right">
            הוספת משימה ל-{quickAddSlot?.time}
            {quickAddSlot && (
              <span className="block text-sm font-normal text-muted-foreground">
                {format(quickAddSlot.date, "EEEE, dd/MM", { locale: he })}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={actions.submitQuickAdd} className="flex gap-2">
          <Input
            value={quickAddTitle}
            onChange={(e) => board.setQuickAddTitle(e.target.value)}
            placeholder="שם המשימה..."
            autoFocus
            enterKeyHint="send"
            className="flex-1"
          />
          <Button
            type="submit"
            disabled={!quickAddTitle.trim() || mutations.addTask.isPending}
          >
            <Plus className="h-4 w-4 ml-1" />
            הוסף
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
