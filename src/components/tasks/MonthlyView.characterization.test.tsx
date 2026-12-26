/**
 * Characterization test for MonthlyView: seeded months, tasks and a hovered
 * drop target at a fixed "today", clicks on every day and task, with the DOM,
 * droppable ids and callbacks hashed into one digest.
 */
import { createHash } from "node:crypto";
import { format } from "date-fns";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MonthlyView } from "./MonthlyView";
import {
  pick,
  rng,
  seededMonth,
  seededTasks,
  world,
} from "./monthly/monthlyWorld.test-fixture";

vi.mock("@dnd-kit/core", async () => ({
  useDroppable: (await import("./monthly/monthlyWorld.test-fixture"))
    .fakeUseDroppable,
}));
vi.mock("@/components/ui/scroll-area", () => ({
  ScrollArea: (props: { className?: string; children?: React.ReactNode }) => (
    <div data-scroll={props.className}>{props.children}</div>
  ),
}));

const RUNS = Number(process.env.MONTHLY_RUNS ?? 800);
const DIGEST =
  "e609598e356d2054d5309367772871009c830ecdbead43928ac7bf52358d2b95";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 12, 15));
});
afterAll(() => {
  vi.useRealTimers();
});

function playRun(seed: number): string {
  const r = rng(seed);
  world.r = r;
  world.log.length = 0;
  world.overDay = pick(r, [-1, 1, 12, 31]);
  const month = r() < 0.2 ? new Date(2026, 11, 3, 9) : seededMonth(r);
  const tasks = seededTasks(r, month);
  const { container } = render(
    <MonthlyView
      currentDate={month}
      tasks={tasks}
      onDayClick={(d) => world.log.push(`day ${format(d, "yyyy-MM-dd HH:mm")}`)}
      onTaskClick={(t) => world.log.push(`task ${t.id}`)}
    />,
  );
  const trace: Array<unknown> = [container.innerHTML, world.log.splice(0)];
  const targets = Array.from(
    container.querySelectorAll<HTMLElement>(".cursor-pointer"),
  );
  for (const el of targets) {
    fireEvent.click(el);
    trace.push(world.log.splice(0));
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("MonthlyView (characterization)", () => {
  it("renders the seeded months to the pinned digest", () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.MONTHLY_FROM ?? 0); i < RUNS; i++) {
      const h = playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
