import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { GoalEditor } from "./GoalEditor";

const dbCalls: Array<Array<unknown>> = [];
const state: {
  goal: Record<string, unknown> | null;
  updateError: { message: string } | null;
} = { goal: null, updateError: null };
const createExecutionGoal = vi.fn();
const runGoalIteration = vi.fn();
const toastError = vi.fn();
const toastSuccess = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({
        data: { session: { access_token: "token-a" } },
      }),
    },
    from: (table: string) => ({
      select: (columns: string) => ({
        eq: (column: string, value: unknown) => ({
          maybeSingle: async () => {
            dbCalls.push(["select", table, columns, column, value]);
            return { data: state.goal, error: null };
          },
        }),
      }),
      update: (patch: unknown) => ({
        eq: async (column: string, value: unknown) => {
          dbCalls.push(["update", table, patch, column, value]);
          return { error: state.updateError };
        },
      }),
    }),
  },
}));

vi.mock("@/lib/goalExecution", () => ({
  createExecutionGoal: (...args: Array<unknown>) =>
    createExecutionGoal(...args),
  runGoalIteration: (...args: Array<unknown>) => runGoalIteration(...args),
}));

vi.mock("sonner", () => ({
  toast: {
    error: (...args: Array<unknown>) => toastError(...args),
    success: (...args: Array<unknown>) => toastSuccess(...args),
  },
}));

/** A goals row with the engine columns. */
function engineGoal(overrides: Record<string, unknown> = {}) {
  return {
    id: "goal-1",
    tenant_id: "tenant-a",
    title: "להוריד CPL",
    description: "תיאור ישן",
    objective: "מטרה",
    completion_criteria: "CPL מתחת ל-40",
    status: "in_progress",
    priority: "high",
    autonomous_mode: false,
    engine_status: "EXECUTING",
    iteration_count: 3,
    next_run_at: "2026-12-01T12:00:00Z",
    ...overrides,
  };
}

/** Drops Radix's generated ids, which follow render order, from a snapshot. */
function stableHtml(html: string) {
  return html.replace(/radix-:r\w+:/g, "radix-id");
}

/** Renders the editor for a goal id, or the new-goal form for null. */
function openGoal(goalId: string | null, tenantId: string | null = "tenant-a") {
  const onDone = vi.fn();
  const view = render(
    withTestQuery(
      <GoalEditor tenantId={tenantId} goalId={goalId} onDone={onDone} />,
    ),
  );
  return { ...view, onDone };
}

describe("GoalEditor", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T10:00:00Z"));
    dbCalls.length = 0;
    state.goal = null;
    state.updateError = null;
    createExecutionGoal.mockReset();
    runGoalIteration.mockReset();
    toastError.mockReset();
    toastSuccess.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("creates an execution goal in the tenant", async () => {
    createExecutionGoal.mockResolvedValue({ notice: "יש יעד דומה" });
    const user = userEvent.setup();
    const { container, onDone } = openGoal(null);

    expect(stableHtml(container.innerHTML)).toMatchSnapshot();
    await user.type(screen.getByLabelText("היעד"), " יעד ");
    await user.type(screen.getByLabelText("תיאור ומטרה עסקית"), "מטרה");
    await user.click(screen.getByRole("switch"));
    await user.click(screen.getByRole("button", { name: "צור יעד" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(createExecutionGoal.mock.calls).toEqual([
      [
        "token-a",
        "tenant-a",
        {
          title: " יעד ",
          autonomous: false,
          description: "מטרה",
          objective: "מטרה",
          completion_criteria: undefined,
        },
      ],
    ]);
    expect(toastSuccess).toHaveBeenCalledWith("היעד נוצר", {
      description: "יש יעד דומה",
    });
    expect(dbCalls).toEqual([]);
  });

  it("refuses a goal without a tenant or a title", async () => {
    const user = userEvent.setup();
    openGoal(null, null);
    await user.type(screen.getByLabelText("היעד"), "יעד");
    await user.click(screen.getByRole("button", { name: "צור יעד" }));
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("אין ארגון פעיל"),
    );

    openGoal(null);
    await user.click(screen.getAllByRole("button", { name: "צור יעד" })[1]);
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("חסרה כותרת"));
    expect(createExecutionGoal).not.toHaveBeenCalled();
  });

  it("shows a saved goal and turns its engine on", async () => {
    state.goal = engineGoal();
    const user = userEvent.setup();
    const { container, onDone } = openGoal("goal-1");

    await screen.findByDisplayValue("להוריד CPL");
    expect(stableHtml(container.innerHTML)).toMatchSnapshot();
    expect(screen.queryByRole("button", { name: /הרץ איטרציה/ })).toBeNull();
    await user.click(screen.getByRole("switch"));
    await user.click(screen.getByRole("button", { name: "שמור" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(dbCalls).toEqual([
      ["select", "goals", "*", "id", "goal-1"],
      [
        "update",
        "goals",
        {
          title: "להוריד CPL",
          description: "מטרה",
          completion_criteria: "CPL מתחת ל-40",
          status: "in_progress",
          priority: "high",
          objective: "מטרה",
          autonomous_mode: true,
          next_run_at: "2026-12-01T10:00:00.000Z",
        },
        "id",
        "goal-1",
      ],
      ["select", "goals", "*", "id", "goal-1"],
    ]);
    expect(toastSuccess).toHaveBeenCalledWith("נשמר", undefined);
  });

  it("saves only the columns an old goal row has", async () => {
    state.goal = {
      id: "goal-2",
      title: "יעד ישן",
      description: "תיאור",
      completion_criteria: null,
      status: null,
      priority: null,
    };
    const user = userEvent.setup();
    const { onDone } = openGoal("goal-2");

    await screen.findByDisplayValue("תיאור");
    await user.click(screen.getByRole("button", { name: "שמור" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(dbCalls[1]).toEqual([
      "update",
      "goals",
      {
        title: "יעד ישן",
        description: "תיאור",
        completion_criteria: null,
        status: "active",
        priority: "normal",
      },
      "id",
      "goal-2",
    ]);
  });

  it("runs an iteration of an autonomous goal", async () => {
    state.goal = engineGoal({ autonomous_mode: true });
    runGoalIteration.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    openGoal("goal-1");

    await user.click(
      await screen.findByRole("button", { name: "הרץ איטרציה עכשיו" }),
    );

    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith("הופעלה איטרציה של מנוע היעד"),
    );
    expect(runGoalIteration.mock.calls).toEqual([
      ["token-a", "tenant-a", "goal-1"],
    ]);
  });

  it("reports a failed save", async () => {
    state.goal = engineGoal();
    state.updateError = { message: "denied" };
    const user = userEvent.setup();
    const { onDone } = openGoal("goal-1");

    await screen.findByDisplayValue("להוריד CPL");
    await user.click(screen.getByRole("button", { name: "שמור" }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith("denied"));
    expect(onDone).not.toHaveBeenCalled();
  });

  it("says when the goal is missing", async () => {
    openGoal("goal-9");

    expect(await screen.findByText("היעד לא נמצא.")).toBeTruthy();
  });
});
