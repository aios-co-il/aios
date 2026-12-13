/** Seeded filters and steps for the task filters dialog's characterization test. */
import { act, fireEvent } from "@testing-library/react";
import { defaultTaskFilters, type TaskFilterState } from "@/lib/taskFilters";

/** A small seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks one item of `list`. */
export function pick<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** Seeded filters on top of the defaults. */
export function seededFilters(r: () => number): TaskFilterState {
  return {
    ...defaultTaskFilters,
    taskType: pick(r, ["all", "campaign", "other", "weird"]),
    association: pick(r, ["all", "clients", "general", "x"]),
    showAllRecurring: r() < 0.5,
  };
}

/** What the harness lets a step change. */
export type Controls = {
  setOpen: (open: boolean) => void;
  setFilters: (f: TaskFilterState) => void;
  sameFilters: () => void;
};

/** Plays one seeded step and returns what it did. */
export function step(r: () => number, c: Controls): string {
  const roll = r();
  if (roll < 0.12) {
    const open = r() < 0.6;
    act(() => c.setOpen(open));
    return `open ${String(open)}`;
  }
  if (roll < 0.22) {
    const next = seededFilters(r);
    act(() => c.setFilters(next));
    return `filters ${JSON.stringify(next)}`;
  }
  if (roll < 0.27) {
    act(() => c.sameFilters());
    return "same filters";
  }
  if (roll < 0.32) {
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });
    return "escape";
  }
  const clickable = Array.from(
    document.body.querySelectorAll<HTMLElement>("button, label"),
  );
  if (clickable.length === 0) {
    return "nothing";
  }
  const i = Math.floor(r() * clickable.length);
  fireEvent.click(clickable[i]);
  return `click ${i} ${clickable[i].textContent ?? ""}`;
}
