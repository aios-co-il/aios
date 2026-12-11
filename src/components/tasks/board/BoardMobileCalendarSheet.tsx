import { CalendarDays } from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import { TasksPeriodNav } from "../TasksPeriodNav";
import { TasksViewSwitcher } from "../TasksViewSwitcher";
import { tasksPeriodLabel } from "../tasksPeriodLabel";
import { BoardPeriodView } from "./BoardPeriodView";
import type { BoardViewProps } from "./boardViewProps";

/** The mobile calendar sheet; its weekly view shows the current day only. */
export function BoardMobileCalendarSheet(props: BoardViewProps) {
  const { board, actions } = props;
  return (
    <Sheet
      open={board.mobileCalendarOpen}
      onOpenChange={board.setMobileCalendarOpen}
    >
      <SheetContent
        side="bottom"
        className="h-[92dvh] max-h-[92dvh] p-3 flex flex-col gap-2 rounded-t-2xl md:hidden"
      >
        <SheetHeader className="space-y-2 text-right shrink-0 pr-8">
          <SheetTitle className="flex items-center gap-2 justify-start">
            <CalendarDays className="h-5 w-5" />
            יומן משימות
          </SheetTitle>
          <div className="flex flex-wrap items-center gap-2 justify-between">
            <TasksPeriodNav
              onPrev={actions.goToPrev}
              onNext={actions.goToNext}
              onToday={actions.goToToday}
            />
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold truncate">
                {tasksPeriodLabel(board.viewMode, board.currentDate, {
                  short: true,
                })}
              </span>
              <TasksViewSwitcher
                value={board.viewMode}
                onChange={actions.changeViewMode}
                iconsOnly
              />
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <BoardPeriodView {...props} days={[board.currentDate]} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
