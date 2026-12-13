/** Stubs for the chat view's row, quick input and detail panel: they show their props and log calls. */
import { useEffect, useState } from "react";
import { out } from "./chatWorld.test-fixture";

type Row = Record<string, unknown>;

/** Stands in for ChatTaskRow. */
export function ChatTaskRowStub(props: {
  task: Row;
  isSelected: boolean;
  today: Date;
  onSelect: () => void;
  onToggleComplete: (taskId: string, completed: boolean) => void;
}) {
  const id = String(props.task.id);
  return (
    <div data-row={id} data-selected={String(props.isSelected)}>
      <span>{props.today.toISOString()}</span>
      <button
        type="button"
        data-testid={`row-select-${id}`}
        onClick={props.onSelect}
      />
      <button
        type="button"
        data-testid={`row-toggle-${id}`}
        onClick={() => props.onToggleComplete(id, props.task.status !== "done")}
      />
    </div>
  );
}

/** Stands in for QuickTaskInput. */
export function QuickTaskInputStub(props: {
  onAddTask: (payload: Row) => void;
  disabled?: boolean;
  clientsList?: Array<Row>;
  campaignersList?: Array<Row>;
  defaultCampaignerId?: string | null;
}) {
  const { onAddTask, ...rest } = props;
  return (
    <div data-testid="quick" data-props={JSON.stringify(rest)}>
      <button
        type="button"
        data-testid="quick-add"
        onClick={() => onAddTask({ title: "חדשה" })}
      />
    </div>
  );
}

/** Stands in for TaskDetailDialog: logs each mount, so a key change shows. */
export function TaskDetailDialogStub(props: {
  task: Row | null;
  open: boolean;
  variant: string;
  onOpenChange: (open: boolean) => void;
  onDelete: (taskId: string) => void;
  onMoveToBacklog?: (taskId: string) => void;
}) {
  const id = props.task ? String(props.task.id) : "none";
  // The first task id this instance saw: a remount (key change) resets it.
  const [first] = useState(id);
  useEffect(() => {
    out.log.push(`detail mount ${props.variant} ${id}`);
  }, [props.variant, id]);
  return (
    <div
      data-testid="detail"
      data-variant={props.variant}
      data-open={String(props.open)}
      data-task={id}
      data-first={first}
      data-backlog={String(Boolean(props.onMoveToBacklog))}
    >
      <button
        type="button"
        data-testid="detail-close"
        onClick={() => props.onOpenChange(false)}
      />
      <button
        type="button"
        data-testid="detail-keep"
        onClick={() => props.onOpenChange(true)}
      />
      <button
        type="button"
        data-testid="detail-delete"
        onClick={() => props.task && props.onDelete(id)}
      />
      <button
        type="button"
        data-testid="detail-backlog"
        onClick={() => props.onMoveToBacklog?.(id)}
      />
    </div>
  );
}
