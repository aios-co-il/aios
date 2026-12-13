/** Logging stand-ins for the backlog card and quick add in the backlog panel's characterization test. */
import type { Task } from "../taskTypes";

function names(list?: Array<Record<string, string>>): string {
  return list ? list.map((x) => x.id).join(",") : String(list);
}

/** Stands in for a backlog card: shows its props and clicks through. */
export function FakeBacklogTaskCard(props: {
  task: Task;
  isOverdue: boolean;
  onClick: () => void;
  onToggleComplete: (id: string, done: boolean) => void;
  clientsList?: Array<{ id: string; name: string }>;
  campaignersList?: Array<{ id: string; full_name: string }>;
  onUpdateClient?: unknown;
  onUpdateCampaigner?: unknown;
}) {
  return (
    <button
      type="button"
      data-card={props.task.id}
      data-overdue={String(props.isOverdue)}
      data-lists={`${names(props.clientsList)}|${names(props.campaignersList)}`}
      data-updates={`${typeof props.onUpdateClient}|${typeof props.onUpdateCampaigner}`}
      onClick={() => {
        props.onClick();
        props.onToggleComplete(props.task.id, true);
      }}
    />
  );
}

/** Stands in for the quick add: shows its props and adds one task on click. */
export function FakeQuickTaskInput(props: {
  onAddTask: (p: unknown) => void;
  disabled?: boolean;
  defaultCampaignerId?: string | null;
  clientsList?: Array<{ id: string }>;
}) {
  return (
    <button
      type="button"
      data-quick=""
      data-disabled={String(props.disabled)}
      data-default={String(props.defaultCampaignerId)}
      data-clients={names(props.clientsList as never)}
      onClick={() => props.onAddTask({ title: "new" })}
    />
  );
}
