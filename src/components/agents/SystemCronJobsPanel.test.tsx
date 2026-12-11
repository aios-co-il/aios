import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { SystemCronJobsPanel } from "./SystemCronJobsPanel";

const job = {
  jobid: 7,
  jobname: "unknown-test-job",
  schedule: "0 9 * * *",
  active: true,
  command: "select 1",
  last_run_at: "2026-12-01T10:00:00Z",
  last_status: "failed",
  last_duration_ms: 120,
  last_return_message: "boom",
  success_count_7d: 5,
  fail_count_7d: 2,
};

const rpc = vi
  .fn<(name: string, args?: unknown) => Promise<unknown>>()
  .mockImplementation((name) => {
    if (name === "list_system_cron_jobs") {
      return Promise.resolve({ data: [job], error: null });
    }
    if (name === "get_cron_job_history") {
      return Promise.resolve({
        data: [
          {
            runid: 1,
            status: "succeeded",
            start_time: "2026-12-01T09:00:00Z",
            duration_ms: 80,
            return_message: "1 row",
          },
        ],
        error: null,
      });
    }
    return Promise.resolve({ data: null, error: null });
  });

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (name: string, args?: unknown) => rpc(name, args) },
}));

/** How many times the job list was read. */
function listCalls() {
  return rpc.mock.calls.filter(([name]) => name === "list_system_cron_jobs")
    .length;
}

/** Render the panel with its own query cache. */
function renderPanel() {
  return render(withTestQuery(<SystemCronJobsPanel />));
}

describe("SystemCronJobsPanel", () => {
  it("shows the job's last failure and run counts", async () => {
    renderPanel();

    expect(await screen.findAllByText("unknown-test-job")).not.toHaveLength(0);
    expect(screen.getByText("boom")).toBeInTheDocument();
    expect(screen.getByText(/5 \(7 ימים\)/)).toBeInTheDocument();
    expect(screen.getByText("✗ 2")).toBeInTheDocument();
  });

  it("runs a job now and saves an edited schedule", async () => {
    renderPanel();
    const user = userEvent.setup();

    await user.click(await screen.findByTitle("הפעל עכשיו"));
    expect(rpc).toHaveBeenCalledWith("run_system_cron_job_now", {
      p_jobid: 7,
    });

    await user.click(screen.getByTitle("ערוך"));
    const dialog = await screen.findByRole("dialog");
    const input = within(dialog).getByPlaceholderText("0 9 * * *");
    await user.clear(input);
    await user.type(input, "0 5 * * *");
    await user.click(within(dialog).getByRole("button", { name: "שמור" }));
    expect(rpc).toHaveBeenCalledWith("update_system_cron_job", {
      p_jobid: 7,
      p_schedule: "0 5 * * *",
      p_active: true,
    });
  });

  it("reloads the job list after a saved schedule", async () => {
    renderPanel();
    const user = userEvent.setup();

    await user.click(await screen.findByTitle("ערוך"));
    const before = listCalls();
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "שמור" }));

    await waitFor(() => expect(listCalls()).toBeGreaterThan(before));
  });

  it("opens the run history", async () => {
    renderPanel();
    const user = userEvent.setup();

    await user.click(await screen.findByTitle("היסטוריה"));
    expect(await screen.findByText("1 row")).toBeInTheDocument();
    expect(screen.getByText("80ms")).toBeInTheDocument();
  });
});
