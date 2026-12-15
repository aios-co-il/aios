/**
 * Characterization test for TasksChatView: seeded tasks, page settings and
 * steps (search, tab and row clicks, detail panel actions, task list
 * changes), with every DOM state and callback hashed into one pinned digest.
 */
import { createHash } from "node:crypto";
import { useState } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { OpenClosedFilter } from "@/lib/taskFilters";
import { TasksChatView, type ChatTask } from "./TasksChatView";
import {
  out,
  pick,
  rng,
  seededTask,
  seededWorld,
  state,
  type ChatWorld,
} from "./chat-view/chatWorld.test-fixture";

vi.mock("@/hooks/use-mobile", async () => {
  const w = await import("./chat-view/chatWorld.test-fixture");
  return { useIsMobile: () => w.state.mobile };
});
vi.mock("@/components/tasks/ChatTaskRow", async () => ({
  ChatTaskRow: (await import("./chat-view/chatStubs.test-fixture"))
    .ChatTaskRowStub,
}));
vi.mock("@/components/tasks/QuickTaskInput", async () => ({
  QuickTaskInput: (await import("./chat-view/chatStubs.test-fixture"))
    .QuickTaskInputStub,
}));
vi.mock("@/components/tasks/detail/TaskDetailDialog", async () => ({
  TaskDetailDialog: (await import("./chat-view/chatStubs.test-fixture"))
    .TaskDetailDialogStub,
}));

const RUNS = Number(process.env.CHAT_RUNS ?? 1500);
const STEPS = 14;
const DIGEST =
  "6cecb22619aab5185d5a417538f9ec8a4292401f32586a3a9f1e263749328405";

type R = () => number;
type Rows = Array<Record<string, unknown>>;

const page: {
  setTasks: (update: (prev: Rows) => Rows) => void;
  setSelected: (id: string | null) => void;
} = { setTasks: () => undefined, setSelected: () => undefined };

/** The board around the chat view: keeps what it is told, or only logs it. */
function Harness({ world }: { world: ChatWorld }) {
  const [tasks, setTasks] = useState<Rows>(world.tasks);
  const [selected, setSelected] = useState(world.selectedTaskId);
  const [filter, setFilter] = useState(world.openClosed);
  const [recurring, setRecurring] = useState(world.showAllRecurring);
  const [search, setSearch] = useState(world.listSearch);
  page.setTasks = setTasks;
  page.setSelected = setSelected;
  return (
    <TasksChatView
      tasks={tasks as unknown as Array<ChatTask>}
      selectedTaskId={selected}
      onSelectTask={(task) => {
        out.log.push(`select ${task?.id ?? "null"}`);
        setSelected(task?.id ?? null);
      }}
      onToggleComplete={(id, done) => out.log.push(`toggle ${id} ${done}`)}
      onDelete={(id, g) => out.log.push(`delete ${id} ${String(g)}`)}
      onMoveToBacklog={
        world.hasBacklog ? (id) => out.log.push(`backlog ${id}`) : undefined
      }
      onAddTask={
        world.hasAddTask
          ? (p) => out.log.push(`add ${JSON.stringify(p)}`)
          : undefined
      }
      isLoading={world.isLoading}
      clientsList={[{ id: "c-1", name: "לקוח א" }]}
      campaignersList={[{ id: "u-1", full_name: "רון" }]}
      defaultCampaignerId="u-1"
      openClosedFilter={filter}
      onOpenClosedFilterChange={
        world.hasFilterChange
          ? (v: OpenClosedFilter) => {
              out.log.push(`filter ${v}`);
              setFilter(v);
            }
          : undefined
      }
      showAllRecurring={recurring}
      onShowAllRecurringChange={
        world.hasRecurring
          ? (v) => {
              out.log.push(`recurring ${v}`);
              setRecurring(v);
            }
          : undefined
      }
      listSearch={search}
      onListSearchChange={
        world.controlledSearch
          ? (v) => {
              out.log.push(`search ${v}`);
              setSearch(v);
            }
          : undefined
      }
      hideListSearch={world.hideListSearch}
    />
  );
}

function changeTasks(r: R, n: number): string {
  const kind = pick(r, ["drop", "flip", "add"]);
  const at = r();
  act(() =>
    page.setTasks((prev) => {
      const i = Math.floor(at * prev.length);
      if (kind === "add") {
        return [...prev, seededTask(rng(n), 50 + n)];
      }
      if (prev.length === 0) {
        return prev;
      }
      if (kind === "drop") {
        return prev.filter((_, k) => k !== i);
      }
      return prev.map((t, k) =>
        k === i ? { ...t, status: t.status === "done" ? "todo" : "done" } : t,
      );
    }),
  );
  return `tasks:${kind}:${at.toFixed(3)}`;
}

function step(r: R, n: number): string {
  const roll = r();
  if (roll < 0.2) {
    const input = document.body.querySelector("input");
    const value = pick(r, ["", "דנה", "report", " לקוח ", "zz", "acme"]);
    if (!input) {
      return "type:none";
    }
    fireEvent.change(input, { target: { value } });
    return `type:${value}`;
  }
  if (roll < 0.7) {
    const buttons = Array.from(document.body.querySelectorAll("button"));
    if (buttons.length === 0) {
      return "click:none";
    }
    const el = pick(r, buttons);
    fireEvent.click(el);
    return `click:${el.dataset.testid ?? el.textContent}`;
  }
  if (roll < 0.88) {
    return changeTasks(r, n);
  }
  const id = pick(r, [null, "t-0", "t-1", "t-3", "gone"]);
  act(() => page.setSelected(id));
  return `selected:${id}`;
}

function playRun(seed: number): string {
  const r = rng(seed);
  const world = seededWorld(r);
  state.mobile = world.mobile;
  out.log = [];
  render(<Harness world={world} />);
  const trace: Array<unknown> = [document.body.innerHTML, out.log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r, seed + i), out.log.splice(0), document.body.innerHTML);
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("TasksChatView (characterization)", () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T09:30:00Z"));
  });
  afterAll(() => {
    vi.useRealTimers();
  });

  it("plays the seeded runs to the pinned digest", () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.CHAT_FROM ?? 0); i < RUNS; i++) {
      const h = playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
