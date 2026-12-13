import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { SystemJobEditor } from "./SystemJobEditor";

const rpcCalls: Array<[string, unknown]> = [];
const rpcErrors: Record<string, { message: string }> = {};
const toastError = vi.fn();
const toastSuccess = vi.fn();

const JOBS = [
  {
    jobid: 7,
    jobname: "dispatch-agent-tasks-every-5min",
    schedule: "*/5 * * * *",
    active: true,
  },
  {
    jobid: 8,
    jobname: "undocumented-job",
    schedule: "0 3 * * *",
    active: false,
  },
];

const HISTORY = [
  { runid: 1, start_time: "2026-12-01T08:00:00Z", status: "succeeded" },
  { runid: 2, start_time: "2026-12-01T07:55:00Z", status: "failed" },
];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: async (name: string, args?: unknown) => {
      rpcCalls.push([name, args]);
      if (rpcErrors[name]) {
        return { data: null, error: rpcErrors[name] };
      }
      if (name === "list_system_cron_jobs") {
        return { data: JOBS, error: null };
      }
      if (name === "get_cron_job_history") {
        return { data: HISTORY, error: null };
      }
      return { data: null, error: null };
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    error: (...args: Array<unknown>) => toastError(...args),
    success: (...args: Array<unknown>) => toastSuccess(...args),
  },
}));

/** Renders the editor for one job and waits for its schedule field. */
async function openJob(jobId: string, onDone = vi.fn()) {
  const view = render(
    withTestQuery(
      <SystemJobEditor tenantId="tenant-a" jobId={jobId} onDone={onDone} />,
    ),
  );
  return { ...view, onDone };
}

/** The calls that change a job, without the reads. */
function writes() {
  return rpcCalls.filter(
    ([name]) =>
      name !== "list_system_cron_jobs" && name !== "get_cron_job_history",
  );
}

describe("SystemJobEditor", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T10:00:00Z"));
    rpcCalls.length = 0;
    for (const name of Object.keys(rpcErrors)) {
      delete rpcErrors[name];
    }
    toastError.mockReset();
    toastSuccess.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("shows the job, its schedule preview and its last runs", async () => {
    const { container } = await openJob("7");

    expect(await screen.findByDisplayValue("*/5 * * * *")).toBeTruthy();
    await screen.findByText("הצליחה");
    expect(container.innerHTML).toMatchSnapshot();
    expect(rpcCalls).toEqual(
      expect.arrayContaining([
        ["list_system_cron_jobs", undefined],
        ["get_cron_job_history", { p_jobid: 7, p_limit: 10 }],
      ]),
    );
  });

  it("saves a preset schedule and the active switch", async () => {
    const user = userEvent.setup();
    const { onDone } = await openJob("7");

    await screen.findByDisplayValue("*/5 * * * *");
    await user.click(screen.getByRole("button", { name: "כל שעה" }));
    await user.click(screen.getByRole("switch"));
    await user.click(screen.getByRole("button", { name: "שמור" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(writes()).toEqual([
      [
        "update_system_cron_job",
        { p_jobid: 7, p_schedule: "0 * * * *", p_active: false },
      ],
    ]);
    expect(toastSuccess).toHaveBeenCalledWith("נשמר");
  });

  it("turns an Israel time into a UTC daily schedule", async () => {
    const user = userEvent.setup();
    const { container } = await openJob("8");

    await screen.findByDisplayValue("0 3 * * *");
    const time =
      container.querySelector<HTMLInputElement>('input[type="time"]');
    if (!time) {
      throw new Error("no time field");
    }
    await user.type(time, "08:30");

    expect(screen.getByDisplayValue("30 6 * * *")).toBeTruthy();
    expect(container.innerHTML).toMatchSnapshot();
  });

  it("refuses an invalid schedule", async () => {
    const user = userEvent.setup();
    await openJob("7");

    const field = await screen.findByDisplayValue("*/5 * * * *");
    await user.clear(field);
    await user.type(field, "nope");

    expect(screen.getAllByText("תזמון לא תקין").length).toBe(1);
    expect(
      screen.getByRole("button", { name: "שמור" }).hasAttribute("disabled"),
    ).toBe(true);
  });

  it("reports a failed save", async () => {
    rpcErrors.update_system_cron_job = { message: "denied" };
    const user = userEvent.setup();
    const { onDone } = await openJob("7");

    await screen.findByDisplayValue("*/5 * * * *");
    await user.click(screen.getByRole("button", { name: "שמור" }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith("denied"));
    expect(onDone).not.toHaveBeenCalled();
  });

  it("runs the job now only after confirmation", async () => {
    const confirm = vi.spyOn(window, "confirm");
    const user = userEvent.setup();
    await openJob("7");
    await screen.findByDisplayValue("*/5 * * * *");

    confirm.mockReturnValueOnce(false);
    await user.click(screen.getByRole("button", { name: "הרץ עכשיו" }));
    expect(writes()).toEqual([]);

    confirm.mockReturnValueOnce(true);
    await user.click(screen.getByRole("button", { name: "הרץ עכשיו" }));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("הופעל"));
    expect(writes()).toEqual([["run_system_cron_job_now", { p_jobid: 7 }]]);
  });

  it("says when the job is missing", async () => {
    await openJob("99");

    expect(
      await screen.findByText("המשימה לא נמצאה, או שאין הרשאה למשימות מערכת."),
    ).toBeTruthy();
  });
});
