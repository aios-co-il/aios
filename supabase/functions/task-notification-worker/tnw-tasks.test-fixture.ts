// Seeded task rows for the task-notification-worker characterization test:
// assignees, creators, priorities, due dates, reminders and every marker
// either set or still empty.
import { pick } from "../_shared/testing/seeded.ts";

const SET = "2026-12-09T08:00:00Z";
const RECENT = "2026-12-10T09:59:40Z";

/** A marker that is unset, set long ago, or set seconds ago. */
function marker(r: () => number): string | null {
  return r() < 0.55 ? null : pick(r, [SET, RECENT]);
}

/** One seeded task row in the shape TASK_COLUMNS selects. */
export function taskRow(
  r: () => number,
  seed: number,
  n: number,
): Record<string, unknown> {
  return {
    id: `task-${seed}-${n}`,
    tenant_id: `tenant-${n % 2}`,
    title: pick(r, ["Call back", "Send offer", "משימה"]),
    status: pick(r, ["open", "open", "in_progress", "done"]),
    priority: pick(r, [1, 5, 8, 10]),
    created_at: pick(r, [
      "2026-12-09T06:00:00Z",
      "2026-12-10T04:00:00Z",
      "2026-12-10T09:30:00Z",
      "2026-12-10T05:00:00Z",
    ]),
    due_date: pick(r, [null, "2026-12-08", "2026-12-10", "2026-12-11"]),
    due_time: pick(r, [null, "09:00", "18:30"]),
    created_by: pick(r, [null, "user-a", "user-b"]),
    campaigner_id: pick(r, [null, "camp-1", "camp-2"]),
    sales_person_id: pick(r, [null, null, "sales-1"]),
    self_reminder_at: pick(r, [
      null,
      "2026-12-10T09:00:00Z",
      "2026-12-14T09:00:00Z",
    ]),
    self_reminder_sent_at: marker(r),
    assignment_notification_sent_at: marker(r),
    high_priority_reminder_sent_at: marker(r),
    high_priority_creator_notified_at: marker(r),
    completion_creator_notified_at: marker(r),
    overdue_notified_at: marker(r),
    overdue_creator_notified_at: marker(r),
    recurrence_frequency: null,
    recurrence_previous_task_id: null,
  };
}

/** Rows of task_notification_holds waiting for release. */
export function holdRows(
  r: () => number,
  seed: number,
): Array<Record<string, unknown>> {
  const count = pick(r, [0, 0, 1, 2]);
  return Array.from({ length: count }, (_, n) => ({
    id: `hold-${seed}-${n}`,
    task_id: `task-${seed}-${n}`,
    notification_type: "task_assigned",
    hold_until: pick(r, ["2026-12-10T08:00:00Z", "2026-12-08T08:00:00Z"]),
    request_body: pick(r, [
      {
        trigger_type: "task_assigned",
        tenant_id: "tenant-0",
        data: { task_id: "t" },
      },
      { trigger_type: "task_assigned", tenant_id: 4, data: {} },
      "broken",
    ]),
  }));
}
