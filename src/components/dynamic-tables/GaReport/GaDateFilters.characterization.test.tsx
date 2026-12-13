import { createHash } from "node:crypto";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  choose,
  clickEl,
  html,
  settle,
} from "@/components/forms/edit-client/editClientUi.test-fixture";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { gaFiltersCase } from "./gaDateFiltersCases.test-fixture";
import { GaDateFiltersHarness } from "./GaDateFiltersHarness.test-fixture";

const mobile = vi.hoisted(() => ({ on: false }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => mobile.on }));

beforeAll(() => {
  stubRadixPointer();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 15, 12));
});
afterAll(() => {
  vi.useRealTimers();
});

/** Runs one case and returns its shots and callback log. */
async function runCase(seed: number): Promise<string> {
  const c = gaFiltersCase(seed);
  mobile.on = c.mobile;
  const log: Array<string> = [];
  const shots: Array<string> = [];
  /** Records one callback with its value. */
  function rec(name: string, value: unknown) {
    log.push(`${name}:${JSON.stringify(value)}`);
  }
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(<GaDateFiltersHarness c={c} log={rec} />);
  await settle();
  shots.push(html());
  if (c.pick !== undefined) {
    await choose(user, 0, c.pick);
    shots.push(html());
  }
  if (c.openCalendar) {
    const trigger = document
      .querySelector(".lucide-calendar")
      ?.closest("button");
    await clickEl(user, trigger);
    shots.push(html());
  }
  for (const index of c.days) {
    const days = screen
      .queryAllByRole("gridcell")
      .filter((d) => d.tagName === "BUTTON" || d.querySelector("button"));
    const target = days[index];
    await clickEl(
      user,
      target?.tagName === "BUTTON" ? target : target?.querySelector("button"),
    );
    shots.push(html());
  }
  if (c.toggleComparison) {
    await clickEl(user, screen.getByRole("switch"));
    shots.push(html());
  }
  cleanup();
  return JSON.stringify({ shots, log });
}

describe("GaDateFilters characterization", () => {
  it("renders and reports the same for 150 seeded cases", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 150; seed++) {
      const out = await runCase(seed);
      digests.push(createHash("sha256").update(out).digest("hex").slice(0, 16));
    }
    expect(digests).toMatchSnapshot();
  }, 120000);
});
