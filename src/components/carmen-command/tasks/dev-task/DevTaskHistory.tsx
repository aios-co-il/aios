import type { DevTaskDetail } from "./devTaskApi";

/** Collapsible list of a dev task's events, hidden when it has none. */
export function DevTaskHistory({
  events,
}: {
  events: DevTaskDetail["events"] | undefined;
}) {
  if (!events?.length) {
    return null;
  }
  return (
    <details>
      <summary className="cursor-pointer text-xs text-muted-foreground">
        היסטוריה
      </summary>
      <ul className="mt-1 space-y-0.5 text-xs">
        {events.map((e) => (
          <li key={e.id}>
            {new Date(e.created_at).toLocaleString("he-IL")} · {e.event_type}
          </li>
        ))}
      </ul>
    </details>
  );
}
