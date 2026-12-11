import { describe, expect, it } from "vitest";
import { buildAgentTaskPayload, type AgentTaskForm } from "./agentTaskPayload";

const form: AgentTaskForm = {
  title: " בדיקת דופק ",
  prompt: "",
  when: "at",
  at: "2026-12-12T09:00",
  agentId: "agent-1",
  customEngine: false,
  engine: "",
  mode: "none",
  enabled: true,
};

const finishedOnce = {
  schedule_type: "once",
  scheduled_at: new Date("2026-12-12T09:00").toISOString(),
  status: "completed",
  task_mode: "background",
};

describe("buildAgentTaskPayload", () => {
  it("re-queues a new one-off task", () => {
    const payload = buildAgentTaskPayload({
      form,
      task: null,
      isNew: true,
      cron: null,
      nextRun: null,
    });

    expect(payload).toMatchObject({
      title: "בדיקת דופק",
      description: null,
      schedule_type: "once",
      status: "pending",
      last_run: null,
    });
  });

  it("does not re-queue a finished task whose time did not change", () => {
    const payload = buildAgentTaskPayload({
      form: { ...form, title: "שם חדש" },
      task: finishedOnce,
      isNew: false,
      cron: null,
      nextRun: null,
    });

    expect(payload).not.toHaveProperty("status");
    expect(payload).not.toHaveProperty("last_run");
    expect(payload.task_mode).toBe("background");
  });

  it("re-queues a finished task moved to a new minute, unless it is running", () => {
    const moved = { ...form, at: "2026-12-12T10:00" };

    expect(
      buildAgentTaskPayload({
        form: moved,
        task: finishedOnce,
        isNew: false,
        cron: null,
        nextRun: null,
      }),
    ).toMatchObject({ status: "pending", last_run: null });
    expect(
      buildAgentTaskPayload({
        form: moved,
        task: { ...finishedOnce, status: "running" },
        isNew: false,
        cron: null,
        nextRun: null,
      }),
    ).not.toHaveProperty("status");
  });

  it("schedules a recurring task from now and leaves a disabled one unscheduled", () => {
    const recurring = { ...form, when: "recurring" as const };
    const args = {
      task: { status: "running" },
      isNew: false,
      cron: "0 9 * * *",
      nextRun: "2026-12-12T07:00:00.000Z",
    };

    expect(buildAgentTaskPayload({ form: recurring, ...args })).toMatchObject({
      schedule_type: "recurring",
      next_run: "2026-12-12T07:00:00.000Z",
      scheduled_at: null,
      status: "running",
    });
    expect(
      buildAgentTaskPayload({
        form: { ...recurring, enabled: false },
        ...args,
      }).next_run,
    ).toBeNull();
  });
});
