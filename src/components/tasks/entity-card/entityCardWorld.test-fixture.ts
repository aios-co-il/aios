/** Seeded tasks and card props for the entity task card's characterization test. */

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

const NAMES = [null, undefined, "", "  ", "דנה", " Avi "];

function maybe<T>(r: () => number, make: () => T): T | null | undefined {
  return pick(r, [null, undefined, make()]);
}

/** A seeded task with every assignment field sometimes missing or blank. */
export function seededTask(r: () => number) {
  return {
    id: `task-${Math.floor(r() * 99)}`,
    title: pick(r, ["פגישה", "", "Report Q4"]),
    priority: pick(r, [-1, 0, 3, 4, 7, 8, 10]),
    due_date: pick(r, [
      null,
      undefined,
      "2026-12-12T12:00:00Z",
      "2026-01-31T12:00:00Z",
    ]),
    notes: pick(r, [null, undefined, "", "להתקשר"]),
    campaigners: maybe(r, () => ({ full_name: pick(r, NAMES) })),
    sales_people: maybe(r, () => ({ full_name: pick(r, NAMES) })),
    clients: maybe(r, () => ({ name: pick(r, NAMES) })),
    leads: maybe(r, () => ({ company_name: pick(r, NAMES) })),
    creator_name: pick(r, NAMES),
  };
}

/** Seeded card props other than the callbacks. */
export function seededCardProps(r: () => number) {
  return {
    task: seededTask(r),
    isCompleted: r() < 0.4,
    clientName: pick(r, [undefined, "", " לקוח ", "Acme"]),
    compact: pick(r, [undefined, false, true]),
    tintByPriority: pick(r, [undefined, false, true]),
  };
}
