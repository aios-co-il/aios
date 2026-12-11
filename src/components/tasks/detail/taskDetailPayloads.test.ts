import { describe, expect, test } from "vitest";

import {
  buildRecurrencePayload,
  buildTaskSavePayload,
} from "./taskDetailPayloads";
import type { TaskDetailForm } from "./useTaskDetailForm";

function form(overrides: Partial<TaskDetailForm> = {}): TaskDetailForm {
  return {
    title: "Call client",
    notes: "",
    priority: 5,
    status: "open",
    dueDate: new Date(2026, 11, 14),
    targetDate: undefined,
    recurrence: { frequency: null, weekday: null, monthday: null, time: null },
    clientId: "",
    leadId: "lead-1",
    dueTime: "09:30",
    durationMinutes: 60,
    attachments: [],
    assignedCampaignerId: "camp-1",
    selfReminderEnabled: true,
    selfReminderAt: "2026-12-13T08:00",
    ...overrides,
  } as TaskDetailForm;
}

describe("buildTaskSavePayload", () => {
  test("stores dates, empty ids as null and the reminder only for the user's own task", () => {
    const own = buildTaskSavePayload(form(), false, "camp-1");
    const other = buildTaskSavePayload(form(), false, "camp-2");

    expect(own).toMatchObject({
      due_date: "2026-12-14",
      due_time: "09:30:00",
      target_date: null,
      client_id: null,
      lead_id: "lead-1",
      campaigner_id: "camp-1",
    });
    expect(own.self_reminder_at).toBe(
      new Date("2026-12-13T08:00").toISOString(),
    );
    expect(other.self_reminder_at).toBeNull();
    expect(own).not.toHaveProperty("recurrence_frequency");
  });

  test("clears the rule of a task that stops recurring", () => {
    const payload = buildTaskSavePayload(form(), true, null);

    expect(payload).toMatchObject({
      recurrence_frequency: null,
      recurrence_weekday: null,
      recurrence_monthday: null,
    });
  });

  test("a task that becomes weekly keeps the weekday and uses the recurrence time", () => {
    const weekly = form({
      recurrence: {
        frequency: "weekly",
        weekday: 1,
        monthday: 5,
        time: "07:00",
      },
    });

    const payload = buildTaskSavePayload(weekly, false, null);

    expect(payload).toMatchObject({
      recurrence_frequency: "weekly",
      recurrence_weekday: 1,
      recurrence_monthday: null,
    });
    expect(payload.due_time).toBe("07:00:00");
    expect(typeof payload.due_date).toBe("string");
  });
});

describe("buildRecurrencePayload", () => {
  test("turning recurrence off clears the rule without touching the date", () => {
    const payload = buildRecurrencePayload(
      { frequency: null, weekday: null, monthday: null, time: null },
      true,
      "09:00",
      undefined,
    );

    expect(payload).toEqual({
      recurrence_interval: 1,
      recurrence_frequency: null,
      recurrence_weekday: null,
      recurrence_monthday: null,
    });
  });

  test("an already recurring task keeps its due date", () => {
    const payload = buildRecurrencePayload(
      { frequency: "monthly", weekday: null, monthday: 10, time: null },
      true,
      "09:00",
      undefined,
    );

    expect(payload).toEqual({
      recurrence_interval: 1,
      recurrence_frequency: "monthly",
      recurrence_weekday: null,
      recurrence_monthday: 10,
      due_time: "09:00:00",
    });
  });
});
