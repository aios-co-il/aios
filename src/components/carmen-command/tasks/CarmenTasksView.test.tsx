import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import type { CarmenTaskRow } from "@/lib/carmenTaskRows";
import { CarmenTasksView } from "./CarmenTasksView";

const updates: Array<{ table: string; values: unknown }> = [];

const rows: Array<CarmenTaskRow> = [
  {
    key: "agent_tasks:t1",
    kind: "recurring",
    source: "agent_tasks",
    id: "t1",
    title: "דוח בוקר",
    subtitle: null,
    scheduleLabel: "כל יום 08:00",
    status: "paused",
    enabled: false,
    lastRunAt: null,
    nextRunAt: null,
    executorLabel: "כרמן",
    updatedAt: null,
    raw: { status: "paused", schedule_type: "once" },
  },
  {
    key: "goals:g1",
    kind: "goal",
    source: "goals",
    id: "g1",
    title: "להגדיל לידים",
    subtitle: null,
    scheduleLabel: "בלולאה",
    status: "running",
    enabled: true,
    lastRunAt: null,
    nextRunAt: null,
    executorLabel: null,
    updatedAt: null,
    raw: {},
  },
];

vi.mock("../useCarmenTasks", () => ({
  carmenTasksKey: (tenantId: string | null) => ["carmen-tasks", tenantId],
  useCarmenTasks: () => ({
    data: { rows, systemJobsVisible: false },
    isLoading: false,
    error: null,
  }),
}));

/** A query chain that records updates and reads no heartbeat settings. */
function chain(table: string) {
  const q = {
    select: () => q,
    eq: () => q,
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    update: (values: unknown) => {
      updates.push({ table, values });
      return { eq: () => Promise.resolve({ error: null }) };
    },
  };
  return q;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => chain(table) },
}));

/** Render the list on the "all" filter. */
function renderView(onNavigate = vi.fn()) {
  render(
    withTestQuery(
      <CarmenTasksView
        tenantId="t1"
        filter="all"
        onFilterChange={vi.fn()}
        onNavigate={onNavigate}
      />,
    ),
  );
  return onNavigate;
}

describe("CarmenTasksView", () => {
  it("lists tasks with counts and hides the system filter", () => {
    renderView();

    expect(screen.getByText("דוח בוקר")).toBeInTheDocument();
    expect(screen.getByText("להגדיל לידים")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /הכל\s*2/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /מערכת/ })).toBeNull();
    expect(screen.getByText(/1 רצות עכשיו/)).toBeInTheDocument();
  });

  it("resumes a paused agent task as pending", async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getAllByRole("switch", { name: "הפעלה" })[0]);

    expect(updates).toContainEqual({
      table: "agent_tasks",
      values: { enabled: true, status: "pending" },
    });
  });

  it("opens a task and the heartbeat settings", async () => {
    const user = userEvent.setup();
    const onNavigate = renderView();

    await user.click(screen.getByText("להגדיל לידים"));
    await user.click(screen.getByText("הדופק של כרמן ובדיקות דופק לקמפיינים"));

    expect(onNavigate).toHaveBeenCalledWith("task/goals/g1");
    expect(onNavigate).toHaveBeenCalledWith("task/heartbeat");
  });
});
