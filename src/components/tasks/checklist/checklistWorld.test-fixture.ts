/** Seeded rows, tasks and steps for the task checklist's characterization test. */
import { act, fireEvent } from "@testing-library/react";
import { db, type Row } from "./checklistDb.test-fixture";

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

export const TASKS = ["task-1", "task-1", "task-2", ""];

/** Seeded checklist rows across two tasks. */
export function seededRows(r: () => number): Array<Row> {
  const n = Math.floor(r() * 7);
  return Array.from({ length: n }, (_, i) => ({
    id: `i${i}`,
    task_id: pick(r, ["task-1", "task-1", "task-2"]),
    tenant_id: "t1",
    title: pick(r, ["GA4", "Search Console", "תג מנג׳ר", ""]),
    is_done: r() < 0.4,
    sort_order: Math.floor(r() * 3),
    created_at: `2026-12-0${1 + Math.floor(r() * 3)}`,
  }));
}

const TYPED = ["", "  ", "פיקסל", " GTM ", "x"];

/** Plays one seeded step and returns what it did. */
export function step(r: () => number, reprop: () => void): string {
  const roll = r();
  if (roll < 0.15 && db.held.length > 0) {
    const i = Math.floor(r() * db.held.length);
    const [held] = db.held.splice(i, 1);
    act(() => held.release());
    return `release ${i}`;
  }
  if (roll < 0.2) {
    act(() => reprop());
    return "reprop";
  }
  const input = document.querySelector("input");
  if (roll < 0.35 && input) {
    const value = pick(r, TYPED);
    fireEvent.change(input, { target: { value } });
    return `type ${value}`;
  }
  const form = document.querySelector("form");
  if (roll < 0.45 && form) {
    fireEvent.submit(form);
    return "submit";
  }
  const clickable = Array.from(document.body.querySelectorAll("button"));
  if (clickable.length === 0) {
    return "nothing";
  }
  const i = Math.floor(r() * clickable.length);
  fireEvent.click(clickable[i]);
  return `click ${i} ${clickable[i].getAttribute("aria-label") ?? ""}`;
}
