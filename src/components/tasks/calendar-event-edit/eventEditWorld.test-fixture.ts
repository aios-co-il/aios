/** Seeded calendar events and dialog props for the calendar event edit dialog's characterization test. */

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

type R = () => number;

/** Everything the handlers and stubs saw in one run, in order. */
export const out = { log: [] as Array<string> };

const STARTS = [
  "2026-12-10T09:00:00Z",
  "2026-12-10T09:00:00",
  "2026-12-10T23:30:00Z",
  "2026-12-10",
  "bad",
  "",
];
const ENDS = [
  "2026-12-10T10:30:00Z",
  "2026-12-10T09:00:00Z",
  "2026-12-10T08:00:00Z",
  "2026-12-11T00:15:00",
  "nope",
];

/** One seeded event, or none. */
export function seededEvent(r: R, n: number) {
  if (r() < 0.12) {
    return null;
  }
  return {
    id: `ev-${n % 3}`,
    // Google can omit the title, so the world also sends undefined.
    title: pick(r, ["פגישה", "", "Sync", undefined]) as string,
    start: pick(r, STARTS),
    end: pick(r, ENDS),
    description: pick(r, [undefined, "", "לסכם עם דנה"]),
    colorId: pick(r, [undefined, "5"]),
  };
}

/** The seeded dialog props for one render. */
export function seededProps(r: R, n: number) {
  return {
    event: seededEvent(r, n),
    open: r() < 0.85,
    hasCreateTask: r() < 0.6,
    isLoading: pick(r, [undefined, false, true]),
  };
}
