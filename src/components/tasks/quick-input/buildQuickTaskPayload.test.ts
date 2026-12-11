import { describe, expect, it } from "vitest";
import {
  buildQuickTaskPayload,
  type QuickTaskDraft,
} from "./buildQuickTaskPayload";

const draft: QuickTaskDraft = {
  title: "להתקשר",
  clientId: "c1",
  campaignerId: "p1",
  collaboratorIds: ["p2"],
  reminderAt: null,
  executionDate: new Date(2026, 11, 14),
  executionTime: "10:00",
  targetDate: new Date(2026, 11, 20),
  recurrence: { frequency: null, weekday: null, monthday: null, time: null },
};

describe("buildQuickTaskPayload", () => {
  it("formats the dates of a one-off task", () => {
    expect(buildQuickTaskPayload(draft)).toMatchObject({
      executionDate: "2026-12-14",
      executionTime: "10:00",
      targetDate: "2026-12-20",
      selfReminderAt: null,
      recurrenceFrequency: null,
      recurrenceWeekday: null,
    });
  });

  it("starts a weekly task on its weekday and uses the recurrence time", () => {
    const payload = buildQuickTaskPayload({
      ...draft,
      recurrence: {
        frequency: "weekly",
        weekday: 3,
        monthday: 9,
        time: "08:30",
      },
    });
    expect(payload.recurrenceWeekday).toBe(3);
    expect(payload.recurrenceMonthday).toBeNull();
    expect(payload.executionTime).toBe("08:30");
    expect(new Date(`${payload.executionDate}T00:00`).getDay()).toBe(3);
  });

  it("turns the reminder into an ISO time", () => {
    expect(
      buildQuickTaskPayload({ ...draft, reminderAt: "2026-12-08T09:00" })
        .selfReminderAt,
    ).toBe(new Date("2026-12-08T09:00").toISOString());
  });
});
