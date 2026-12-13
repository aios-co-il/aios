import { createHash } from "node:crypto";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  html,
  settle,
} from "@/components/forms/edit-client/editClientUi.test-fixture";
import { stubResizeObserver } from "@/test/stubResizeObserver";
import { SharedDateFilter } from "./SharedDateFilter";
import { sharedDateFilterCase } from "./sharedDateFilterCases.test-fixture";
import type { SharedDateSelection } from "./useSharedTableData";

beforeAll(() => {
  stubResizeObserver();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 11, 12));
});
afterAll(() => vi.useRealTimers());

const log: Array<string> = [];

/** The filter over a parent that keeps the chosen selection. */
function Harness({ initial }: { initial: SharedDateSelection }) {
  const [value, setValue] = useState(initial);
  return (
    <SharedDateFilter
      value={value}
      onChange={(next) => {
        log.push(JSON.stringify(next));
        setValue(next);
      }}
    />
  );
}

/** Opens the custom range and pages its start calendar back `months` months. */
async function pageStartCalendarBack(
  user: ReturnType<typeof userEvent.setup>,
  months: number,
) {
  await user.keyboard("{Escape}{Escape}");
  await user.click(document.querySelectorAll("button")[0]);
  await user.click(await screen.findByText("טווח מותאם אישית..."));
  for (let i = 0; i < months; i++) {
    const back = document.querySelector('button[name="previous-month"]');
    if (!back) {
      return;
    }
    await user.click(back);
  }
  await settle();
}

/** Clicks seeded buttons, menu items and days, hashing every shot. */
async function digestOf(seed: number): Promise<string> {
  const c = sharedDateFilterCase(seed);
  log.length = 0;
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(<Harness initial={c.value} />);
  await settle();
  const shots = [html()];
  for (const pick of c.clicks) {
    const all = [
      ...document.querySelectorAll("button, [role=menuitem]"),
    ].filter((el) => !(el as HTMLButtonElement).disabled);
    if (all.length === 0) {
      break;
    }
    const el = all[Math.floor(pick * all.length)];
    shots.push("click " + el.textContent);
    await user.click(el);
    await settle();
    shots.push(html());
  }
  if (c.monthsBack > 0) {
    await pageStartCalendarBack(user, c.monthsBack);
    shots.push(html());
  }
  cleanup();
  const state = JSON.stringify({ shots, log });
  return createHash("sha256").update(state).digest("hex").slice(0, 12);
}

describe("SharedDateFilter characterization", () => {
  it("picks the same windows for 200 seeded flows", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 200; seed++) {
      digests.push(seed + ":" + (await digestOf(seed)));
    }
    expect(digests.join(" ").match(/.{1,130}/g)).toMatchSnapshot();
  }, 400_000);
});
