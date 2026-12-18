/** Seeded backlog tasks and a fake drop target for the backlog panel's characterization test. */
import type { Task } from "../taskTypes";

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

/** The run's log and whether a drag is over the panel. */
export const world = { log: [] as Array<string>, isOver: false };

/** Seeded tasks around the fixed today (12.12.2026), with dates far enough from it that every timezone groups them alike. */
export function seededTasks(r: () => number): Array<Task> {
  const n = Math.floor(r() * 8);
  return Array.from({ length: n }, (_, i) => ({
    id: `t${i}`,
    title: `task ${i}`,
    status: "todo",
    due_date: pick(r, [null, "2026-12-01", "2026-12-08", "2026-12-20"]),
    due_time: pick(r, [null, "08:00", "23:00"]),
    created_at: pick(r, [
      undefined,
      "2026-12-01T10:00:00",
      "2026-12-05T10:00:00",
    ]),
  })) as unknown as Array<Task>;
}

/** Stands in for `useDroppable`: logs the id. */
export function fakeUseDroppable({ id }: { id: string }) {
  world.log.push(`droppable ${id}`);
  return { setNodeRef: () => undefined, isOver: world.isOver };
}
