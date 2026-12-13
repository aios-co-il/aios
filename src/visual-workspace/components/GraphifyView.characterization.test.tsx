import { createHash } from "node:crypto";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, describe, expect, it, vi } from "vitest";
import { GraphifyView } from "./GraphifyView";
import { gv, makeGraphifyCase } from "../graphify/graphifyCases.test-fixture";

vi.mock("../hooks/useGraphify", () => ({
  useGraphifyOverview: () => gv.c.overview,
  useGraphifyCommunity: (key: string | null) => {
    gv.log.push("community " + key);
    return key ? gv.c.subgraph : { data: undefined };
  },
  useGraphifySearch: (q: string) => {
    gv.log.push("search " + JSON.stringify(q));
    return q.trim().length >= 2
      ? { data: gv.c.hits, isFetching: gv.c.searching }
      : { data: undefined, isFetching: false };
  },
}));
vi.mock("./GraphCanvas", async () => {
  const s = await import("../graphify/graphifyStubs.test-fixture");
  return { GraphCanvas: s.StubCanvas, GraphLegend: s.StubLegend };
});

vi.useFakeTimers();
afterAll(() => vi.useRealTimers());

/** Clicks the first element that matches `selector`, if any. */
function clickFirst(root: HTMLElement, selector: string): boolean {
  const el = root.querySelector(selector);
  if (el) {
    fireEvent.click(el);
  }
  return !!el;
}

/** Runs one seeded flow and returns its digest. */
function digestOf(seed: number): string {
  cleanup();
  gv.c = makeGraphifyCase(seed);
  gv.log = [];
  const { container } = render(<GraphifyView />);
  const shots = [container.innerHTML];
  const input = container.querySelector("input");
  if (input && gv.c.query !== null) {
    fireEvent.change(input, { target: { value: gv.c.query } });
    shots.push(container.innerHTML);
    act(() => void vi.advanceTimersByTime(299));
    shots.push(container.innerHTML);
    act(() => void vi.advanceTimersByTime(100));
    shots.push(container.innerHTML);
    act(() => void vi.advanceTimersByTime(1));
    shots.push(container.innerHTML);
  }
  if (gv.c.openFrom === "hit") {
    clickFirst(container, "button.text-primary");
  } else if (gv.c.openFrom === "card") {
    const cards = container.querySelectorAll(".cursor-pointer");
    if (cards[gv.c.cardIndex]) {
      fireEvent.click(cards[gv.c.cardIndex]);
    }
  }
  shots.push(container.innerHTML);
  if (gv.c.pickNode) {
    clickFirst(container, `[data-node="${gv.c.pickNode}"]`);
    shots.push(container.innerHTML);
  }
  if (gv.c.back) {
    const back = [...container.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("חזרה"),
    );
    if (back) {
      fireEvent.click(back);
    }
    shots.push(container.innerHTML);
    // Reopening shows no node selected.
    const cards = container.querySelectorAll(".cursor-pointer");
    if (cards[gv.c.cardIndex]) {
      fireEvent.click(cards[gv.c.cardIndex]);
    }
    shots.push(container.innerHTML);
  }
  const state = JSON.stringify({ shots, log: gv.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 16);
}

describe("GraphifyView characterization", () => {
  it("keeps the same DOM and hook calls for 200 seeded flows", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 200; seed++) {
      digests.push(seed + ":" + digestOf(seed));
    }
    expect(digests).toMatchSnapshot();
  });
});
