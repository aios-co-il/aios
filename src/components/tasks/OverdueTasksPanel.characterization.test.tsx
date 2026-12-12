/**
 * Characterization test for the task backlog panel: seeded tasks at a fixed
 * today, variants, lists and callbacks, a drag hovering, and clicks on every
 * control, with the DOM and every callback hashed into one digest.
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { OverdueTasksPanel, TaskBacklogPanel } from "./OverdueTasksPanel";
import {
  pick,
  rng,
  seededTasks,
  world,
} from "./backlog-panel/backlogWorld.test-fixture";

vi.mock("@dnd-kit/core", async () => ({
  useDroppable: (await import("./backlog-panel/backlogWorld.test-fixture"))
    .fakeUseDroppable,
}));
vi.mock("./BacklogTaskCard", async () => ({
  BacklogTaskCard: (await import("./backlog-panel/backlogStubs.test-fixture"))
    .FakeBacklogTaskCard,
}));
vi.mock("./QuickTaskInput", async () => ({
  QuickTaskInput: (await import("./backlog-panel/backlogStubs.test-fixture"))
    .FakeQuickTaskInput,
}));

const RUNS = Number(process.env.BACKLOG_RUNS ?? 1500);
const DIGEST =
  "826b318c1e048547e8a9246480e3112e412583cc2c2bfb1d406580a18abd54ad";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 12, 15));
});
afterAll(() => {
  vi.useRealTimers();
});

function log(line: string): void {
  world.log.push(line);
}

function playRun(seed: number): string {
  const r = rng(seed);
  world.log.length = 0;
  world.isOver = r() < 0.2;
  const Panel = pick(r, [OverdueTasksPanel, TaskBacklogPanel]);
  const { container } = render(
    <Panel
      tasks={seededTasks(r)}
      onToggleComplete={(id, done) => log(`toggle ${id} ${String(done)}`)}
      onTaskClick={(t) => log(`click ${t.id}`)}
      onAddTask={pick(r, [
        undefined,
        (p: unknown) => log(`add ${JSON.stringify(p)}`),
      ])}
      isLoading={pick(r, [undefined, true, false])}
      clientsList={pick(r, [undefined, [{ id: "c1", name: "A" }]])}
      campaignersList={pick(r, [undefined, [{ id: "k1", full_name: "K" }]])}
      defaultCampaignerId={pick(r, [undefined, null, "k1"])}
      onUpdateClient={pick(r, [undefined, () => undefined])}
      onUpdateCampaigner={pick(r, [undefined, () => undefined])}
      variant={pick(r, [undefined, "desktop", "mobileFull"] as const)}
    />,
  );
  const trace: Array<unknown> = [container.innerHTML, world.log.splice(0)];
  for (let i = 0; i < 4; i++) {
    const buttons = Array.from(container.querySelectorAll("button"));
    if (buttons.length === 0) {
      break;
    }
    const b = buttons[Math.floor(r() * buttons.length)];
    fireEvent.click(b);
    trace.push(world.log.splice(0), container.innerHTML);
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("TaskBacklogPanel (characterization)", () => {
  it("renders the seeded panels to the pinned digest", () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.BACKLOG_FROM ?? 0); i < RUNS; i++) {
      const h = playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
