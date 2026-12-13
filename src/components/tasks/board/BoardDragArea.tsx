import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";

import { BoardDesktopView } from "./BoardDesktopView";
import { BoardMobileView } from "./BoardMobileView";
import type { BoardViewProps } from "./boardViewProps";

/** The calendar views inside the drag-and-drop context, with the dragged task's overlay. */
export function BoardDragArea(viewProps: BoardViewProps) {
  const { board, actions } = viewProps;
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 300, tolerance: 8 },
    }),
  );
  const activeTask = board.activeTaskId
    ? board.tasks.find((t) => t.id === board.activeTaskId)
    : null;

  return (
    <DndContext
      sensors={sensors}
      onDragStart={actions.dragStart}
      onDragEnd={actions.dragEnd}
    >
      <BoardMobileView {...viewProps} />
      <BoardDesktopView {...viewProps} />
      <DragOverlay>
        {activeTask ? (
          <div className="rounded-xl border border-s-4 border-s-brand-accent bg-card px-3 py-2 shadow-elevation-2">
            <p className="text-sm font-semibold">{activeTask.title}</p>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
