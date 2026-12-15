/** Seeded months, tasks and drop targets for the monthly view's characterization test. */
import { format } from "date-fns";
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

/** The run's state: randomness, the droppable log and which day is hovered. */
export const world = {
  r: (() => 0) as () => number,
  log: [] as Array<string>,
  overDay: -1,
};

/** The fake `useDroppable`: logs the id as a local date and hovers one seeded day. */
export function fakeUseDroppable({ id }: { id: string }) {
  const local = new Date(id);
  world.log.push(
    `droppable ${format(local, "yyyy-MM-dd HH:mm")} iso ${String(id === local.toISOString())}`,
  );
  return {
    setNodeRef: () => undefined,
    isOver: local.getDate() === world.overDay,
  };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** A seeded month in 2026-2027, as a local mid-month moment. */
export function seededMonth(r: () => number): Date {
  return new Date(
    2026 + Math.floor(r() * 2),
    Math.floor(r() * 12),
    1 + Math.floor(r() * 28),
    9,
  );
}

/** Seeded tasks due around `month`, as local times. */
export function seededTasks(r: () => number, month: Date): Array<Task> {
  const n = Math.floor(r() * 14);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(
      month.getFullYear(),
      month.getMonth() + pick(r, [-1, 0, 0, 0, 1]),
      r() < 0.5 ? 1 + Math.floor(r() * 3) : 1 + Math.floor(r() * 31),
    );
    const due = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(Math.floor(r() * 24))}:15:00`;
    return {
      id: `t${i}`,
      title: pick(r, ["פגישה", "", "Report"]),
      status: pick(r, ["done", "todo", "in_progress"]),
      due_date: r() < 0.1 ? null : due,
      due_time: pick(r, [null, "09:30:00", "7:5"]),
    } as Task;
  });
}
