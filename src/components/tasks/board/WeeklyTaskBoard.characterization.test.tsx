/**
 * Characterization test for the tasks module shell: seeded board state, view
 * modes, notices and the side panel, with every child's props and every
 * callback hashed into one digest.
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, beforeAll, describe as group, expect, it, vi } from "vitest";
import { WeeklyTaskBoard } from "./WeeklyTaskBoard";
import { rng, seedWorld, world } from "./weeklyBoardWorld.test-fixture";

vi.mock("@dnd-kit/core", async () => {
  const w = await import("./weeklyBoardWorld.test-fixture");
  return {
    MouseSensor: function MouseSensor() {},
    TouchSensor: function TouchSensor() {},
    useSensor: (s: { name: string }, o: unknown) => `${s.name}${w.describe(o)}`,
    useSensors: (...s: Array<unknown>) => s,
    DndContext: (p: { children: ReactNode } & Record<string, unknown>) => {
      w.log(`dnd ${w.describe({ ...p, children: null })}`);
      return <div data-dnd="">{p.children}</div>;
    },
    DragOverlay: (p: { children: ReactNode }) => (
      <div data-overlay="">{p.children}</div>
    ),
  };
});
vi.mock("react-router-dom", async () => {
  const w = await import("./weeklyBoardWorld.test-fixture");
  return {
    useSearchParams: () => [
      new URLSearchParams(w.world.taskParam ? `task=${w.world.taskParam}` : ""),
    ],
  };
});
vi.mock("./useWeeklyTaskBoard", async () => {
  const w = await import("./weeklyBoardWorld.test-fixture");
  return {
    useWeeklyTaskBoard: (task: unknown) => {
      w.log(`useWeeklyTaskBoard(${w.describe(task)})`);
      return w.world.board;
    },
  };
});
vi.mock("./useBoardMutations", async () => {
  const w = await import("./weeklyBoardWorld.test-fixture");
  return {
    useBoardMutations: (b: unknown) => {
      w.log(`useBoardMutations(${w.describe(b)})`);
      return w.world.mutations;
    },
  };
});
vi.mock("./useBoardActions", async () => {
  const w = await import("./weeklyBoardWorld.test-fixture");
  return {
    useBoardActions: (b: unknown, m: unknown) => {
      w.log(`useBoardActions(${w.describe(b)},${w.describe(m)})`);
      return w.world.actions;
    },
  };
});
vi.mock("./partitionBoardTasks", async () => {
  const w = await import("./weeklyBoardWorld.test-fixture");
  return {
    partitionBoardTasks: (a: Record<string, unknown>) => {
      w.log(
        `partition ${w.describe(a)} same=${String(a.tasks === w.world.board.tasks)}`,
      );
      return { backlogTasks: ["b", w.day(a.today)], dayTasks: [a.currentDate] };
    },
    countActiveTaskFilters: (f: unknown) => {
      w.log(`count ${w.describe(f)}`);
      return (w.world.board.tasks as Array<unknown>).length % 3;
    },
  };
});
vi.mock("./boardDates", async () => {
  const w = await import("./weeklyBoardWorld.test-fixture");
  return { weekDaysFrom: (d: unknown) => [`week ${w.day(d)}`] };
});
vi.mock("../taskSummary", async () => {
  const w = await import("./weeklyBoardWorld.test-fixture");
  return {
    summarizeTasks: (a: unknown) => {
      w.log(`summarize ${w.describe(a)}`);
      return { total: 3 };
    },
  };
});
vi.mock("../TasksCalendarNotice", async () => ({
  TasksCalendarNotice: (
    await import("./weeklyBoardStubs.test-fixture")
  ).makeStub("Notice"),
}));
vi.mock("../TasksChatView", async () => ({
  TasksChatSearchInput: (
    await import("./weeklyBoardStubs.test-fixture")
  ).makeStub("ChatSearch"),
}));
vi.mock("../TasksSidePanel", async () => ({
  TasksSidePanel: (await import("./weeklyBoardStubs.test-fixture")).makeStub(
    "SidePanel",
  ),
}));
vi.mock("../TasksSummaryList", async () => ({
  TasksSummaryList: (await import("./weeklyBoardStubs.test-fixture")).makeStub(
    "SummaryList",
  ),
}));
vi.mock("./BoardChatView", async () => ({
  BoardChatView: (await import("./weeklyBoardStubs.test-fixture")).makeStub(
    "ChatView",
  ),
}));
vi.mock("./BoardDesktopView", async () => ({
  BoardDesktopView: (await import("./weeklyBoardStubs.test-fixture")).makeStub(
    "DesktopView",
  ),
}));
vi.mock("./BoardMobileView", async () => ({
  BoardMobileView: (await import("./weeklyBoardStubs.test-fixture")).makeStub(
    "MobileView",
  ),
}));
vi.mock("./BoardDialogs", async () => ({
  BoardDialogs: (await import("./weeklyBoardStubs.test-fixture")).makeStub(
    "Dialogs",
  ),
}));
vi.mock("./BoardToolbarFilters", async () => ({
  BoardToolbarFilters: (
    await import("./weeklyBoardStubs.test-fixture")
  ).makeStub("ToolbarFilters"),
}));

const RUNS = Number(process.env.WEEKLY_RUNS ?? 1500);
const DIGEST =
  "a703e1de2507a77c53cd96f063a4c8339dfa61b8a6981aace7bd7c7cb809d7c6";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 12, 15, 30));
});
afterAll(() => {
  vi.useRealTimers();
});

function playRun(seed: number): string {
  const r = rng(seed);
  world.log.length = 0;
  seedWorld(r);
  const { container } = render(<WeeklyTaskBoard />);
  const trace: Array<unknown> = [container.innerHTML, world.log.splice(0)];
  const buttons = Array.from(container.querySelectorAll("button"));
  for (const b of buttons) {
    fireEvent.click(b);
    trace.push(b.textContent, world.log.splice(0));
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

group("WeeklyTaskBoard (characterization)", () => {
  it("renders the seeded boards to the pinned digest", () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.WEEKLY_FROM ?? 0); i < RUNS; i++) {
      const h = playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
