import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { DevTaskEditor } from "./DevTaskEditor";

const devTaskAction = vi.fn();
const toastError = vi.fn();
const toastSuccess = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({
        data: { session: { access_token: "token-a" } },
      }),
    },
  },
}));

vi.mock("@/lib/devTasks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/devTasks")>()),
  devTaskAction: (...args: Array<unknown>) => devTaskAction(...args),
}));

vi.mock("sonner", () => ({
  toast: {
    error: (...args: Array<unknown>) => toastError(...args),
    success: (...args: Array<unknown>) => toastSuccess(...args),
  },
}));

/** Builds a dev task row as the dev-task-center function returns it. */
function devTask(overrides: Record<string, unknown>) {
  return {
    id: "dev-1",
    tenant_id: "tenant-a",
    title: "תיקון כפתור",
    problem: "הכפתור לא עובד",
    expected_behavior: "הכפתור שומר",
    current_behavior: null,
    acceptance_criteria: "בדיקה עוברת",
    dispatch_error: null,
    base_branch: "develop",
    environment: "staging",
    priority: "high",
    status: "draft",
    assigned_agent: "cursor",
    pr_url: "https://github.com/aios-co-il/aios/pull/1",
    cursor_session_url: "https://cursor.com/s/1",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

/** Hides the time zone dependent event time from a snapshot. */
function timeFree(html: string) {
  return html.replace(
    new Date("2026-12-01T10:00:00Z").toLocaleString("he-IL"),
    "<event time>",
  );
}

/** Answers "get" with the given task and records every other action. */
function serveTask(task: ReturnType<typeof devTask> | null) {
  devTaskAction.mockImplementation(
    async (_token: string, body: { action: string }) =>
      body.action === "get"
        ? {
            task,
            events: [
              {
                id: "e1",
                event_type: "created",
                created_at: "2026-12-01T10:00:00Z",
              },
            ],
          }
        : { ok: true },
  );
}

describe("DevTaskEditor", () => {
  beforeEach(() => {
    devTaskAction.mockReset();
    toastError.mockReset();
    toastSuccess.mockReset();
  });

  it("creates a draft with the brief, agent and priority", async () => {
    devTaskAction.mockResolvedValue({ ok: true });
    const onDone = vi.fn();
    const user = userEvent.setup();
    render(
      withTestQuery(
        <DevTaskEditor tenantId="tenant-a" devTaskId={null} onDone={onDone} />,
      ),
    );

    await user.type(screen.getByLabelText("כותרת"), "  משימה  ");
    await user.type(screen.getByLabelText("הבעיה / הבקשה"), "בעיה");
    await user.type(screen.getByLabelText("קריטריוני קבלה"), "קבלה");
    await user.click(screen.getByRole("button", { name: "צור משימת פיתוח" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(devTaskAction.mock.calls).toEqual([
      [
        "token-a",
        {
          action: "create",
          tenant_id: "tenant-a",
          priority: "normal",
          assigned_agent: "cursor",
          brief: {
            title: "משימה",
            problem: "בעיה",
            expected_behavior: undefined,
            acceptance_criteria: "קבלה",
          },
        },
      ],
    ]);
    expect(toastSuccess).toHaveBeenCalledWith(
      "משימת הפיתוח נוצרה כטיוטה — אשרו כדי לשלוח",
    );
  });

  it("refuses a draft without a title", async () => {
    const onDone = vi.fn();
    const user = userEvent.setup();
    render(
      withTestQuery(
        <DevTaskEditor tenantId="tenant-a" devTaskId={null} onDone={onDone} />,
      ),
    );

    await user.click(screen.getByRole("button", { name: "צור משימת פיתוח" }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith("חסרה כותרת"));
    expect(devTaskAction).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("shows a draft task and approves it in its tenant", async () => {
    serveTask(devTask({}));
    const user = userEvent.setup();
    const { container } = render(
      withTestQuery(
        <DevTaskEditor
          tenantId="tenant-a"
          devTaskId="dev-1"
          onDone={vi.fn()}
        />,
      ),
    );

    await screen.findByText("תיקון כפתור");
    expect(timeFree(container.innerHTML)).toMatchSnapshot();
    await user.click(screen.getByRole("button", { name: "אישור" }));

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("עודכן"));
    expect(devTaskAction.mock.calls.map((call) => call[1])).toEqual([
      { action: "get", tenant_id: "tenant-a", id: "dev-1" },
      { action: "approve", tenant_id: "tenant-a", id: "dev-1" },
      { action: "get", tenant_id: "tenant-a", id: "dev-1" },
    ]);
  });

  it("dispatches an approved task, marks done and cancels", async () => {
    serveTask(devTask({ status: "approved", assigned_agent: "claude" }));
    const user = userEvent.setup();
    render(
      withTestQuery(
        <DevTaskEditor
          tenantId="tenant-a"
          devTaskId="dev-1"
          onDone={vi.fn()}
        />,
      ),
    );

    await user.click(
      await screen.findByRole("button", { name: "שליחה ל-claude" }),
    );
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole("button", { name: "סימון כהושלם" }));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole("button", { name: "ביטול המשימה" }));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(3));

    expect(
      devTaskAction.mock.calls
        .map((call) => call[1].action)
        .filter((action) => action !== "get"),
    ).toEqual(["dispatch", "mark_done", "cancel"]);
  });

  it("offers no actions on a finished task and a back button", async () => {
    serveTask(devTask({ status: "done", pr_url: null }));
    const onDone = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      withTestQuery(
        <DevTaskEditor tenantId="tenant-a" devTaskId="dev-1" onDone={onDone} />,
      ),
    );

    await screen.findByText("תיקון כפתור");
    expect(screen.queryByRole("button", { name: "סימון כהושלם" })).toBeNull();
    expect(timeFree(container.innerHTML)).toMatchSnapshot();
    await user.click(screen.getByRole("button", { name: "חזרה" }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("says when the task is missing", async () => {
    serveTask(null);
    render(
      withTestQuery(
        <DevTaskEditor
          tenantId="tenant-a"
          devTaskId="dev-9"
          onDone={vi.fn()}
        />,
      ),
    );

    expect(await screen.findByText("המשימה לא נמצאה.")).toBeTruthy();
  });

  it("does not load a task without a tenant", async () => {
    serveTask(devTask({}));
    render(
      withTestQuery(
        <DevTaskEditor tenantId={null} devTaskId="dev-1" onDone={vi.fn()} />,
      ),
    );

    expect(await screen.findByText("המשימה לא נמצאה.")).toBeTruthy();
    expect(devTaskAction).not.toHaveBeenCalled();
  });
});
