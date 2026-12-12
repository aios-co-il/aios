/** Stubs for dnd-kit, the resizable task item and the day header: they show their inputs and log calls. */
import type { ReactNode } from "react";

/** Stands in for SortableContext. */
export function SortableContext(props: {
  items: Array<string>;
  strategy: unknown;
  children: ReactNode;
}) {
  return (
    <div
      data-sortable={props.items.join(",")}
      data-strategy={String(Boolean(props.strategy))}
    >
      {props.children}
    </div>
  );
}

/** Stands in for ResizableTaskItem. */
export function ResizableTaskItemStub(props: {
  task: { id: string; status: string };
  onToggleComplete: (taskId: string, completed: boolean) => void;
  onClick: () => void;
  onDurationChange?: (taskId: string, minutes: number) => void;
  compact?: boolean;
  slotHeight?: number;
  taskIndex?: number;
  totalTasksInSlot?: number;
}) {
  const { task } = props;
  return (
    <div
      data-task={task.id}
      data-meta={JSON.stringify([
        props.compact,
        props.slotHeight,
        props.taskIndex,
        props.totalTasksInSlot,
      ])}
    >
      <button
        type="button"
        data-testid={`open-${task.id}`}
        onClick={props.onClick}
      />
      <button
        type="button"
        data-testid={`toggle-${task.id}`}
        onClick={() => props.onToggleComplete(task.id, task.status !== "done")}
      />
      <button
        type="button"
        data-testid={`resize-${task.id}`}
        onClick={() => props.onDurationChange?.(task.id, 90)}
      />
    </div>
  );
}

/** Stands in for DayColumnHeader. */
export function DayColumnHeaderStub(props: {
  date: Date;
  today: boolean;
  taskCount: number;
}) {
  return (
    <div
      data-header={`${props.date.toISOString()}|${props.today}|${props.taskCount}`}
    />
  );
}
