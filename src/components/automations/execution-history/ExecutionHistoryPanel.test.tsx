/**
 * Characterization test of the run history panel, written on the single
 * ExecutionHistoryPanel.tsx before it moved to execution-history/. It pins
 * the markup after every expand, re-run and retry-all step, the toasts, the
 * close call, and every automation_logs read and trigger-automation body.
 */
import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { ExecutionHistoryPanel } from "@/components/automations/ExecutionHistoryPanel";
import { html, settle, walkPanel } from "./executionHistorySteps.test-fixture";
import {
  calls,
  world,
  type HistoryWorld,
} from "./executionHistoryWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("./executionHistoryWorld.test-fixture")).fakeSupabase,
}));
vi.mock("@/hooks/use-toast", async () => {
  const fixture = await import("./executionHistoryWorld.test-fixture");
  return {
    toast: (t: unknown) => fixture.calls.push(`toast ${JSON.stringify(t)}`),
  };
});

beforeAll(() => {
  process.env.TZ = "Asia/Jerusalem";
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.setSystemTime(new Date("2026-12-11T09:30:00Z"));
});
afterAll(() => {
  vi.useRealTimers();
});

async function run(open = true, automationId = "auto-1") {
  calls.length = 0;
  world.invokes = 0;
  const steps: Array<string> = [];
  render(
    withTestQuery(
      <ExecutionHistoryPanel
        open={open}
        onClose={() => calls.push("close")}
        automationId={automationId}
      />,
    ),
  );
  steps.push(html());
  await settle();
  steps.push(html());
  if (open) {
    await walkPanel(steps);
  }
  cleanup();
  const hash = createHash("sha256").update(JSON.stringify(steps)).digest("hex");
  return { hash, calls: [...calls] };
}

const CASES: Array<[string, HistoryWorld]> = [
  ["full history, re-runs succeed", { logs: "full", invoke: "ok" }],
  ["full history, re-runs fail", { logs: "full", invoke: "error" }],
  ["full history, re-runs throw", { logs: "full", invoke: "throw" }],
  ["full history, mixed results", { logs: "full", invoke: "mixed" }],
  ["no runs", { logs: "empty", invoke: "ok" }],
  ["read fails", { logs: "error", invoke: "ok" }],
  ["one failed run", { logs: "oneFailed", invoke: "mixed" }],
  ["no failed runs", { logs: "noFailed", invoke: "ok" }],
];

describe("ExecutionHistoryPanel (characterization)", () => {
  for (const [name, w] of CASES) {
    it(name, async () => {
      world.current = w;
      expect(await run()).toMatchSnapshot();
    });
  }
  it("closed panel reads nothing", async () => {
    world.current = CASES[0][1];
    expect(await run(false)).toMatchSnapshot();
  });
  it("no automation id reads nothing", async () => {
    world.current = CASES[0][1];
    expect(await run(true, "")).toMatchSnapshot();
  });
});
