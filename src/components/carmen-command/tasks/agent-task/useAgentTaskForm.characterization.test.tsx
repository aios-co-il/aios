import {
  agentSets,
  formDb,
  storedTasks,
} from "./useAgentTaskForm.test-fixture";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { useAgentTaskForm, type AgentTaskFormState } from "./useAgentTaskForm";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-12T06:00:00Z"));
  vi.stubEnv("TZ", "UTC");
  formDb.calls.length = 0;
  formDb.task = null;
  formDb.agents = agentSets[0];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

function wrapper({ children }: { children: ReactNode }) {
  return withTestQuery(<>{children}</>);
}

/** The form's values without its setters. */
function values(form: AgentTaskFormState) {
  return Object.fromEntries(
    Object.entries(form).filter(([, v]) => typeof v !== "function"),
  );
}

type Props = Parameters<typeof useAgentTaskForm>[0];

async function formFor(props: Props) {
  const view = renderHook(() => useAgentTaskForm(props), { wrapper });
  await waitFor(() =>
    expect(view.result.current.agents.length).toBeGreaterThan(0),
  );
  if (props.taskId) {
    await waitFor(() => expect(view.result.current.task).toBeTruthy());
  }
  await waitFor(() => expect(view.result.current.isLoading).toBe(false));
  return view;
}

describe("useAgentTaskForm characterization", () => {
  it("starts from each stored task", async () => {
    const out = [];
    for (const task of storedTasks) {
      formDb.task = task;
      const { result, unmount } = await formFor({
        tenantId: "t",
        taskId: "task-1",
      });
      out.push(values(result.current));
      unmount();
    }
    expect([out, formDb.calls.slice(0, 4)]).toMatchSnapshot();
  });

  it("retains provider result extensions on the stored task", async () => {
    const storedResult = {
      last_output: "Stored output",
      provider_checkpoint: { cursor: "keep-this-cursor" },
    };
    formDb.task = { ...storedTasks[0], result: storedResult };

    const { result, unmount } = await formFor({
      tenantId: "t",
      taskId: "task-1",
    });

    expect(result.current.task?.result).toEqual(storedResult);
    unmount();
  });

  it("starts from templates, new tasks, and without Carmen", async () => {
    const out = [];
    for (const templateKey of ["pulse", "weekly_report", "nope", null]) {
      for (const defaultRecurring of [true, false]) {
        for (const agents of agentSets) {
          formDb.agents = agents;
          const { result, unmount } = await formFor({
            tenantId: "t",
            taskId: null,
            templateKey,
            defaultRecurring,
          });
          out.push(values(result.current));
          unmount();
        }
      }
    }
    expect(out).toMatchSnapshot();
  });

  it("recomputes the schedule as fields change", async () => {
    const { result } = await formFor({ tenantId: "t", taskId: null });
    const seen = [values(result.current)];
    act(() => result.current.setWhen("recurring"));
    seen.push(values(result.current));
    act(() =>
      result.current.setRec({
        ...result.current.rec,
        hour: 23,
      } as typeof result.current.rec),
    );
    seen.push(values(result.current));
    act(() => result.current.setAgentId(""));
    seen.push(values(result.current));
    expect(seen).toMatchSnapshot();
  });
});
