import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { AgentTaskEditor } from "./AgentTaskEditor";
import { calls, chain, store } from "./AgentTaskEditor.test-fixture";

const invoke = vi.fn();
const toastError = vi.fn();
const toastSuccess = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    auth: {
      getUser: async () => ({ data: { user: { id: "user-a" } } }),
    },
    functions: {
      invoke: (...args: Array<unknown>) => invoke(...args),
    },
  },
}));

// The engine picker needs a router and its own queries; only its value matters here.
vi.mock("@/components/agents/BrainSelector", () => ({
  BrainSelector: ({ value }: { value: string }) => (
    <span data-testid="brain-selector">{value}</span>
  ),
}));

vi.mock("sonner", () => ({
  toast: {
    error: (...args: Array<unknown>) => toastError(...args),
    success: (...args: Array<unknown>) => toastSuccess(...args),
  },
}));

/** The agent_tasks writes, without the reads. */
function taskWrites() {
  return calls
    .filter((call) => call.table === "agent_tasks")
    .map((call) => call.ops)
    .filter((ops) => !ops.some((op) => op[0] === "maybeSingle"));
}

/** Hides Radix's generated ids from a snapshot. */
function stableHtml(html: string) {
  return html.replace(/radix-:r\w+:/g, "radix-id");
}

describe("AgentTaskEditor", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T10:00:00Z"));
    calls.length = 0;
    store.task = null;
    invoke.mockReset();
    invoke.mockResolvedValue({ error: null });
    toastError.mockReset();
    toastSuccess.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("creates a task that runs now with Carmen in its tenant", async () => {
    const onDone = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      withTestQuery(
        <AgentTaskEditor tenantId="tenant-a" taskId={null} onDone={onDone} />,
      ),
    );

    await waitFor(() =>
      expect(calls.some((call) => call.table === "ai_agents")).toBe(true),
    );
    expect(stableHtml(container.innerHTML)).toMatchSnapshot();
    await user.type(screen.getByLabelText("כותרת"), "  בדיקה  ");
    await user.type(screen.getByLabelText("מה לעשות (ההנחיה לסוכן)"), "הנחיה");
    await user.click(screen.getByRole("button", { name: "צור והפעל" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(calls.find((call) => call.table === "ai_agents")?.ops).toEqual([
      ["select", "id, name, engine"],
      ["eq", "tenant_id", "tenant-a"],
      ["order", "created_at"],
    ]);
    expect(taskWrites()).toMatchSnapshot();
    expect(invoke).toHaveBeenCalledWith("run-agent-task", {
      body: { task_id: "task-new" },
    });
    expect(toastSuccess).toHaveBeenCalledWith("נשמר והופעל");
  });

  it("refuses a task without a title", async () => {
    const onDone = vi.fn();
    const user = userEvent.setup();
    render(
      withTestQuery(
        <AgentTaskEditor tenantId="tenant-a" taskId={null} onDone={onDone} />,
      ),
    );

    await user.click(screen.getByRole("button", { name: "צור והפעל" }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith("חסרה כותרת"));
    expect(taskWrites()).toEqual([]);
    expect(onDone).not.toHaveBeenCalled();
  });

  it("fills a quick-start template and creates a recurring task", async () => {
    const onDone = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      withTestQuery(
        <AgentTaskEditor tenantId="tenant-a" taskId={null} onDone={onDone} />,
      ),
    );

    await user.click(
      screen.getByRole("button", { name: "בדיקת דופק לקמפיינים" }),
    );
    expect(stableHtml(container.innerHTML)).toMatchSnapshot();
    await waitFor(() =>
      expect(calls.some((call) => call.table === "ai_agents")).toBe(true),
    );
    await user.click(screen.getByRole("button", { name: "צור משימה" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(taskWrites()).toMatchSnapshot();
    expect(invoke).not.toHaveBeenCalled();
    expect(toastSuccess).toHaveBeenCalledWith("המשימה נוצרה");
  });

  it("shows a stored recurring task and saves it", async () => {
    store.task = {
      id: "task-1",
      tenant_id: "tenant-a",
      title: "דוח שבועי",
      description: "סכמי את השבוע",
      schedule_type: "recurring",
      cron_expression: "0 9 * * 0",
      agent_id: "agent-other",
      engine_model: null,
      task_mode: "background",
      enabled: true,
      status: "done",
      last_run: "2026-11-30T07:00:00Z",
      next_run: "2026-12-07T07:00:00Z",
      result: { last_output: "הכל תקין", last_error: "תקלה ישנה" },
    };
    const onDone = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      withTestQuery(
        <AgentTaskEditor tenantId="tenant-a" taskId="task-1" onDone={onDone} />,
      ),
    );

    await screen.findByDisplayValue("דוח שבועי");
    expect(stableHtml(container.innerHTML)).toMatchSnapshot();
    await user.click(screen.getByRole("button", { name: "שמור" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(calls.find((call) => call.table === "agent_tasks")?.ops).toEqual([
      ["select", "*"],
      ["eq", "id", "task-1"],
      ["maybeSingle"],
    ]);
    expect(taskWrites()).toMatchSnapshot();
    expect(toastSuccess).toHaveBeenCalledWith("נשמר");
  });

  it("saves and runs a stored one-off task now", async () => {
    store.task = {
      id: "task-2",
      tenant_id: "tenant-a",
      title: "תזכורת",
      description: null,
      schedule_type: "once",
      scheduled_at: "2026-12-02T08:00:00Z",
      agent_id: "agent-carmen",
      engine_model: "claude-opus",
      task_mode: "sales",
      enabled: true,
      status: "done",
      result: null,
    };
    const onDone = vi.fn();
    const user = userEvent.setup();
    render(
      withTestQuery(
        <AgentTaskEditor tenantId="tenant-a" taskId="task-2" onDone={onDone} />,
      ),
    );

    await user.click(
      await screen.findByRole("button", { name: "שמור והרץ עכשיו" }),
    );

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(taskWrites()).toMatchSnapshot();
    expect(invoke).toHaveBeenCalledWith("run-agent-task", {
      body: { task_id: "task-2" },
    });
    expect(toastSuccess).toHaveBeenCalledWith("נשמר והופעל");
  });

  it("deletes a stored task after confirming", async () => {
    store.task = {
      id: "task-3",
      tenant_id: "tenant-a",
      title: "למחוק",
      schedule_type: "once",
      agent_id: "agent-carmen",
      enabled: false,
      status: "pending",
    };
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const onDone = vi.fn();
    const user = userEvent.setup();
    render(
      withTestQuery(
        <AgentTaskEditor tenantId="tenant-a" taskId="task-3" onDone={onDone} />,
      ),
    );

    await user.click(await screen.findByRole("button", { name: "מחיקה" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(taskWrites()).toEqual([[["delete"], ["eq", "id", "task-3"]]]);
    expect(toastSuccess).toHaveBeenCalledWith("המשימה נמחקה");
  });

  it("says when a stored task is missing", async () => {
    store.task = null;
    render(
      withTestQuery(
        <AgentTaskEditor
          tenantId="tenant-a"
          taskId="task-missing"
          onDone={vi.fn()}
        />,
      ),
    );

    expect(await screen.findByText("המשימה לא נמצאה.")).toBeTruthy();
  });
});
