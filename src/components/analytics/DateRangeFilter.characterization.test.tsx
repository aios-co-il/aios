import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DateRangeFilter,
  getComparisonRange,
  getDateRangeFromPreset,
  type DatePreset,
  type DateRange,
} from "./DateRangeFilter";
import { calendarState } from "./dateRangeState.test-fixture";

// Day bounds follow the local time zone, as in the browser.
process.env.TZ = "Asia/Jerusalem";

const COUNT = Number(process.env.CHAR_COUNT ?? 150);
const DIGEST =
  "613b8b43bd20d832addef484ecbfbf607e6d85cdf15fc60dbd0eb12724c9dcb3";

vi.mock("@/components/ui/calendar", async () => ({
  Calendar: (await import("./dateRangeFlows.test-fixture")).CalendarStub,
}));
vi.mock("@/components/ui/dropdown-menu", async () => {
  const { OpenWrapper, MenuItemStub } =
    await import("./dateRangeFlows.test-fixture");
  return {
    DropdownMenu: OpenWrapper,
    DropdownMenuTrigger: OpenWrapper,
    DropdownMenuContent: OpenWrapper,
    DropdownMenuItem: MenuItemStub,
    DropdownMenuSeparator: () => null,
  };
});
vi.mock("@/components/ui/popover", async () => {
  const { OpenWrapper } = await import("./dateRangeFlows.test-fixture");
  return {
    Popover: OpenWrapper,
    PopoverContent: OpenWrapper,
    PopoverTrigger: OpenWrapper,
  };
});

const PRESETS: Array<DatePreset> = [
  "today",
  "yesterday",
  "this_week",
  "7_days",
  "14_days",
  "30_days",
  "this_month",
  "last_month",
  "3_months",
  "3_months_calendar",
  "year",
  "all_time",
  "custom",
];

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Seeded random numbers (mulberry32). */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A range as ISO text, or "-". */
function iso(range?: DateRange) {
  return range
    ? `${range.start.toISOString()}..${range.end.toISOString()}`
    : "-";
}

/** Every preset's range and comparison range at the pinned "now". */
function presetGrid() {
  return PRESETS.map((preset) => {
    const range = getDateRangeFromPreset(preset);
    return `${preset} ${iso(range)} ${iso(getComparisonRange(range))}`;
  });
}

/** Disabled answers of both calendars for days around "now". */
function disabledGrid(now: Date) {
  return calendarState.latest.map((props) =>
    [-40, -3, -1, 0, 1, 3]
      .map((offset) => {
        const day = new Date(now.getTime() + offset * 864e5);
        const matcher = props.disabled;
        return typeof matcher === "function" ? String(matcher(day)) : "?";
      })
      .join(","),
  );
}

/** One seed: a pinned "now", then clicks on presets, compare and custom. */
function runSeed(seed: number): string {
  const rand = seeded(seed * 31 + 5);
  const now = new Date(
    Date.UTC(
      2025,
      Math.floor(rand() * 24),
      1 + Math.floor(rand() * 28),
      Math.floor(rand() * 24),
      Math.floor(rand() * 60),
    ),
  );
  vi.setSystemTime(now);
  const log: Array<string> = presetGrid();
  const showComparison = rand() < 0.8;
  render(
    <DateRangeFilter
      showComparison={showComparison}
      onRangeChange={(range, comparison) =>
        log.push(`range ${iso(range)} ${iso(comparison)}`)
      }
      onCompareChange={
        rand() < 0.8 ? (on) => log.push(`compare ${on}`) : undefined
      }
    />,
  );
  for (let step = 0; step < 6; step++) {
    const action = Math.floor(rand() * 5);
    if (action === 0) {
      const items = screen.getAllByRole("menuitem");
      fireEvent.click(items[Math.floor(rand() * (items.length - 1))]);
    } else if (action === 1 && showComparison) {
      fireEvent.click(screen.getByRole("switch"));
    } else if (action === 2 || action === 3) {
      calendarState.pick = new Date(
        now.getTime() - Math.floor(rand() * 60) * 864e5,
      );
      fireEvent.click(
        screen.getByRole("button", { name: `pick ${action - 2}` }),
      );
    } else {
      fireEvent.click(
        screen.getByRole("button", { name: rand() < 0.7 ? "החל" : "ביטול" }),
      );
    }
    log.push(`step ${step} ${action} ${disabledGrid(now).join("|")}`);
    log.push(document.body.innerHTML);
  }
  cleanup();
  calendarState.latest = [];
  return JSON.stringify({ seed, log });
}

describe("DateRangeFilter characterization", () => {
  it(`handles ${COUNT} seeded days and click paths the same way`, async () => {
    vi.useFakeTimers();
    const hash = createHash("sha256");
    const dump: Array<string> = [];
    for (let seed = 1; seed <= COUNT; seed++) {
      const out = runSeed(seed);
      hash.update(out);
      dump.push(out);
    }
    await act(async () => {});
    if (process.env.CHAR_DUMP) {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(process.env.CHAR_DUMP, dump.join("\n"));
    }
    expect(hash.digest("hex")).toBe(DIGEST);
  });
});
