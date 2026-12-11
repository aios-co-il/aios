import { describe, expect, test } from "vitest";

import { defaultTaskFilters } from "../TaskFiltersDialog";
import type { Task } from "../taskTypes";
import {
  countActiveTaskFilters,
  partitionBoardTasks,
} from "./partitionBoardTasks";

const today = new Date(2026, 11, 11);

function task(
  id: string,
  due_date: string | null,
  due_time: string | null,
  status = "open",
): Task {
  return {
    id,
    title: id,
    notes: null,
    status,
    priority: 5,
    due_date,
    due_time,
    client_id: null,
    lead_id: null,
    agency_id: null,
    campaigner_id: null,
    tenant_id: null,
  };
}

describe("partitionBoardTasks", () => {
  test("puts overdue, undated and untimed open tasks in the backlog and timed ones in the range", () => {
    const tasks = [
      task("overdue", "2026-12-09", "10:00:00"),
      task("undated", null, null),
      task("untimed", "2026-12-12", null),
      task("timed", "2026-12-12", "09:00:00"),
      task("done", "2026-12-12", "11:00:00", "done"),
      task("outside", "2026-12-25", "09:00:00"),
    ];

    const groups = partitionBoardTasks({
      tasks,
      today,
      currentDate: new Date(2026, 11, 12),
      dateRange: { start: today, end: new Date(2026, 11, 17) },
      showAllRecurring: false,
    });

    expect(groups.backlogTasks.map((t) => t.id)).toEqual([
      "overdue",
      "undated",
      "untimed",
    ]);
    expect(groups.currentRangeTasks.map((t) => t.id)).toEqual([
      "timed",
      "done",
    ]);
    expect(groups.dailyTasks.map((t) => t.id)).toEqual([
      "untimed",
      "timed",
      "done",
    ]);
  });
});

describe("countActiveTaskFilters", () => {
  test("counts each filter that differs from the defaults", () => {
    expect(countActiveTaskFilters(defaultTaskFilters)).toBe(0);
    expect(
      countActiveTaskFilters({
        ...defaultTaskFilters,
        taskType: "creative",
        showAllRecurring: true,
      }),
    ).toBe(2);
  });
});
