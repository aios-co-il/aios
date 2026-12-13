/**
 * Characterization test for DayColumn: seeded days, tasks, calendar events,
 * drag state and clock, then seeded clicks, double clicks, wheel scrolls and
 * re-renders, with every DOM state and callback hashed into one pinned digest.
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Task } from "./taskTypes";
import { DayColumn } from "./DayColumn";
import {
  out,
  pick,
  rng,
  seedDnd,
  seededProps,
} from "./day-column/dayWorld.test-fixture";

vi.mock("@dnd-kit/core", async () => {
  const s = await import("./day-column/dndStubs.test-fixture");
  return { useDroppable: s.useDroppable, useDraggable: s.useDraggable };
});
vi.mock("@dnd-kit/sortable", async () => ({
  SortableContext: (await import("./day-column/dayStubs.test-fixture"))
    .SortableContext,
  verticalListSortingStrategy: "vertical",
}));
vi.mock("@/components/tasks/ResizableTaskItem", async () => ({
  ResizableTaskItem: (await import("./day-column/dayStubs.test-fixture"))
    .ResizableTaskItemStub,
}));
vi.mock("@/components/tasks/DayColumnHeader", async () => ({
  DayColumnHeader: (await import("./day-column/dayStubs.test-fixture"))
    .DayColumnHeaderStub,
}));

const RUNS = Number(process.env.DAY_RUNS ?? 1200);
const STEPS = 10;
const DIGEST =
  "34db1370eb640a3c51daa8b48ac92ddc27f977bb5cc17d3b54f3f84afbb75fa0";

type R = () => number;
type Props = ReturnType<typeof seededProps>;

function column(p: Props) {
  return (
    <DayColumn
      date={p.date}
      tasks={p.tasks as unknown as Array<Task>}
      onAddTask={(title) => out.log.push(`add ${title}`)}
      onToggleComplete={(id, done) => out.log.push(`toggle ${id} ${done}`)}
      onTaskClick={(task) => out.log.push(`open ${task.id}`)}
      onDurationChange={
        p.hasDuration
          ? (id, minutes) => out.log.push(`duration ${id} ${minutes}`)
          : undefined
      }
      onCalendarEventClick={
        p.hasEventClick
          ? (event) => out.log.push(`event ${JSON.stringify(event)}`)
          : undefined
      }
      onSlotDoubleClick={
        p.hasSlotDouble
          ? (date, time) => out.log.push(`slot ${date.toISOString()} ${time}`)
          : undefined
      }
      calendarEvents={p.calendarEvents as never}
    />
  );
}

function scrollBox(): HTMLElement | null {
  return document.body.querySelector(".overflow-y-auto");
}

function step(r: R, rerender: (p: Props) => void): string {
  const roll = r();
  if (roll < 0.3) {
    const buttons = Array.from(document.body.querySelectorAll("button"));
    if (buttons.length === 0) {
      return "click:none";
    }
    const el = pick(r, buttons);
    fireEvent.click(el);
    return `click:${el.dataset.testid}`;
  }
  if (roll < 0.5) {
    const blocks = Array.from(document.body.querySelectorAll("[data-drag]"));
    if (blocks.length === 0) {
      return "event:none";
    }
    const el = pick(r, blocks);
    const kind = pick(r, ["click", "pointerDown"] as const);
    fireEvent[kind](el);
    return `event:${kind}:${el.getAttribute("data-drag")}`;
  }
  if (roll < 0.65) {
    const slots = Array.from(
      document.body.querySelectorAll<HTMLElement>(".border-b.cursor-pointer"),
    );
    const el = pick(r, slots);
    fireEvent.doubleClick(el);
    return `slot:${slots.indexOf(el)}`;
  }
  if (roll < 0.85) {
    const box = scrollBox();
    const deltaX = pick(r, [0, 5, -30, 80]);
    const deltaY = pick(r, [0, 4, 60]);
    const kept = box ? fireEvent.wheel(box, { deltaX, deltaY }) : "none";
    const outer = document.getElementById("outer");
    const mid = document.getElementById("mid");
    return `wheel:${deltaX}:${deltaY}:${kept}:${outer?.scrollLeft}:${mid?.scrollLeft}`;
  }
  seedDnd(r);
  rerender(seededProps(r));
  return "rerender";
}

function playRun(seed: number): string {
  const r = rng(seed);
  vi.setSystemTime(
    new Date(
      pick(r, [
        "2026-12-10T08:40:00",
        "2026-12-10T18:10:00",
        "2026-12-09T06:00:00",
        "2026-12-10T07:05:00",
        "2026-12-10T21:40:00",
      ]),
    ),
  );
  seedDnd(r);
  const wide = r() < 0.6;
  const overflow = pick(r, ["auto", "scroll", "hidden"]);
  const midOverflow = pick(r, ["auto", "visible"]);
  out.log = [];
  function shell(p: Props) {
    return (
      <div
        id="outer"
        style={{ overflowX: overflow as "auto" }}
        onClick={() => out.log.push("board click")}
      >
        <div id="mid" style={{ overflowX: midOverflow as "auto" }}>
          {column(p)}
        </div>
      </div>
    );
  }
  const view = render(shell(seededProps(r)));
  const outer = document.getElementById("outer") as HTMLElement;
  Object.defineProperty(outer, "scrollWidth", { value: wide ? 900 : 100 });
  Object.defineProperty(outer, "clientWidth", { value: 300 });
  const mid = document.getElementById("mid") as HTMLElement;
  Object.defineProperty(mid, "scrollWidth", { value: 700 });
  Object.defineProperty(mid, "clientWidth", { value: 300 });
  const trace: Array<unknown> = [
    document.body.innerHTML,
    scrollBox()?.scrollTop,
    out.log.splice(0),
  ];
  for (let i = 0; i < STEPS; i++) {
    const s = step(r, (p) => view.rerender(shell(p)));
    trace.push(
      s,
      out.log.splice(0),
      document.body.innerHTML,
      scrollBox()?.scrollTop,
    );
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("DayColumn (characterization)", () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterAll(() => {
    vi.useRealTimers();
  });

  it("plays the seeded runs to the pinned digest", () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.DAY_FROM ?? 0); i < RUNS; i++) {
      const h = playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
