/**
 * Characterization test for TaskChecklistSection: seeded rows in an
 * in-memory `task_checklist_items` table whose calls can be held, a changing
 * task, typing, submits and clicks on checkboxes and buttons, with the DOM,
 * call log, toasts, query cache and rows hashed into one digest.
 */
import { createHash } from "node:crypto";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { TaskChecklistSection } from "./TaskChecklistSection";
import { db } from "./checklist/checklistDb.test-fixture";
import {
  TASKS,
  pick,
  rng,
  seededRows,
  step,
} from "./checklist/checklistWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: {
    from: (await import("./checklist/checklistDb.test-fixture")).fakeFrom,
  },
}));
vi.mock("sonner", async () => {
  const d = await import("./checklist/checklistDb.test-fixture");
  return { toast: { error: (m: string) => d.db.log.push(`toast ${m}`) } };
});

const RUNS = Number(process.env.CHECKLIST_RUNS ?? 600);
const STEPS = 16;
const DIGEST =
  "6e1afb0ce7cf98958bd24ce89b39aa93967ee5cb89d97de87ebd44b6f714e8cc";

const harness: { reprop: () => void } = { reprop: () => undefined };

function Harness(props: { r: () => number; task: string }) {
  const [task, setTask] = useState(props.task);
  const [className, setClassName] = useState<string | undefined>(undefined);
  harness.reprop = () => {
    setTask(pick(props.r, TASKS));
    setClassName(pick(props.r, [undefined, "mt-2"]));
  };
  return (
    <TaskChecklistSection taskId={task} tenantId="t1" className={className} />
  );
}

beforeAll(() => {
  vi.spyOn(Date.prototype, "toISOString").mockReturnValue("NOW");
});
afterAll(() => {
  vi.restoreAllMocks();
});

/** Lets held results, React Query's batched notifications and renders land. */
async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

/** The DOM without Radix's generated ids. */
function html(): string {
  return document.body.innerHTML.replace(/radix-:r\w+:/g, "radix");
}

/** Each cached query's key, data and invalidation. */
function cache(client: QueryClient): Array<unknown> {
  return client
    .getQueryCache()
    .getAll()
    .map((q) => [
      q.queryKey,
      q.state.data,
      q.state.isInvalidated,
      q.state.status,
    ])
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  db.r = r;
  db.log.length = 0;
  db.held.length = 0;
  db.nextId = 0;
  db.rows = seededRows(r);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Harness r={r} task={pick(r, TASKS)} />
    </QueryClientProvider>,
  );
  await settle();
  const trace: Array<unknown> = [html(), db.log.splice(0), cache(client)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r, () => harness.reprop()));
    await settle();
    trace.push(db.log.splice(0), html(), cache(client), db.rows);
  }
  cleanup();
  // Calls still held never settle, so they cannot reach the next run.
  db.held.length = 0;
  client.clear();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("TaskChecklistSection (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.CHECKLIST_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
