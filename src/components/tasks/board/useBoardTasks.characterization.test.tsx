/**
 * Characterization test for useBoardTasks: seeded options changed one field
 * at a time, fetches that answer now, later or fail, outside local edits and
 * refetches; the hook's output, the calls its helpers get and the query cache
 * hash into one digest.
 */
import { createHash } from "node:crypto";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { useBoardTasks } from "./useBoardTasks";
import {
  changedOptions,
  seededOptions,
} from "./tasks-hook/boardTasksOptions.test-fixture";
import { rng, world } from "./tasks-hook/boardTasksWorld.test-fixture";

vi.mock("./fetchBoardTasks", async () => ({
  fetchBoardTasks: (await import("./tasks-hook/boardTasksWorld.test-fixture"))
    .fakeFetchBoardTasks,
}));
vi.mock("./filterBoardViewTasks", async () => ({
  filterBoardViewTasks: (
    await import("./tasks-hook/boardTasksWorld.test-fixture")
  ).fakeFilterBoardViewTasks,
}));
vi.mock("./useViewAsBoardReset", async () => ({
  useViewAsBoardReset: (
    await import("./tasks-hook/boardTasksWorld.test-fixture")
  ).fakeViewAsReset,
}));
vi.mock("@/lib/taskBoardAgency", async () => ({
  syncLocalTasksForAgencyFilter: (
    await import("./tasks-hook/boardTasksWorld.test-fixture")
  ).fakeSync,
}));
vi.mock("sonner", async () => {
  const w = await import("./tasks-hook/boardTasksWorld.test-fixture");
  return { toast: { error: (m: string) => w.world.log.push(`toast ${m}`) } };
});

const RUNS = Number(process.env.BOARD_TASKS_RUNS ?? 500);
const STEPS = 12;
const DIGEST =
  "1da8f31f5a4a5388c8531c8f443f8bc493ab6a258368083b6615291e1aca28c0";

beforeAll(() => {
  vi.spyOn(console, "error").mockImplementation((...args: Array<unknown>) => {
    world.log.push(`console ${args.map(String).join(" ")}`);
  });
});
afterAll(() => {
  vi.restoreAllMocks();
});

async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

type Hook = { current: ReturnType<typeof useBoardTasks> };

function snapshot(result: Hook, client: QueryClient): unknown {
  const { tasks, localTasks, isLoading } = result.current;
  return [
    tasks.map((t) => t.id),
    localTasks.map((t) => t.id),
    isLoading,
    world.log.splice(0),
    client
      .getQueryCache()
      .getAll()
      .map((q) => [JSON.stringify(q.queryKey), q.state.status])
      .sort(),
  ];
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  world.r = r;
  world.log.length = 0;
  world.held.length = 0;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  function wrapper(props: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        {props.children}
      </QueryClientProvider>
    );
  }
  let options = seededOptions(r);
  const { result, rerender } = renderHook(
    (o: typeof options) => useBoardTasks(o as never),
    { initialProps: options, wrapper },
  );
  await settle();
  const trace: Array<unknown> = [snapshot(result, client)];
  for (let i = 0; i < STEPS; i++) {
    const roll = r();
    if (roll < 0.25 && world.held.length > 0) {
      const [held] = world.held.splice(Math.floor(r() * world.held.length), 1);
      act(() => held.settle());
      trace.push("settle");
    } else if (roll < 0.35) {
      const keep = result.current.localTasks.filter(() => r() < 0.5);
      act(() => result.current.setLocalTasks(keep));
      trace.push(`local ${keep.length}`);
    } else if (roll < 0.45) {
      act(() => {
        void client.invalidateQueries();
      });
      trace.push("invalidate");
    } else {
      const { key, next } = changedOptions(r, options);
      options = next;
      rerender(options);
      trace.push(`change ${key}`);
    }
    await settle();
    trace.push(snapshot(result, client));
  }
  cleanup();
  world.held.length = 0;
  client.clear();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("useBoardTasks (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.BOARD_TASKS_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
