/** Seeded days, tasks, calendar events and drag state for the day column's characterization test. */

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
type Row = Record<string, unknown>;

/** Everything the stubs and handlers saw in one run, in order. */
export const out = { log: [] as Array<string> };

/** What the drag-and-drop stubs answer. */
export const dnd = {
  over: new Set<string>(),
  dragging: new Set<string>(),
  transforms: {} as Record<string, { x: number; y: number } | undefined>,
};

const DAYS = ["2026-12-09", "2026-12-10", "2026-12-11"];
const TIMES = [
  "06:30",
  "07:00",
  "07:10",
  "08:30",
  "09:45",
  "12:00",
  "18:30",
  "19:00",
  "20:00",
];

function seededTask(r: R, n: number): Row {
  return {
    id: `t-${n}`,
    title: `משימה ${n}`,
    due_date: pick(r, [null, ...DAYS, "2026-12-10T22:30:00Z"]),
    due_time: pick(r, [
      null,
      "",
      "07:00:00",
      "08:30:00",
      "08:30",
      "12:00:00",
      "12:15:00",
      "19:00:00",
    ]),
    status: pick(r, ["todo", "done"]),
  };
}

function seededEvent(r: R, n: number): Row {
  const day = pick(r, DAYS);
  const start = `${day}T${pick(r, TIMES)}:00Z`;
  const minutes = pick(r, [0, 10, 30, 45, 60, 95]);
  const end = new Date(Date.parse(start) + minutes * 60_000).toISOString();
  return {
    id: `e-${n}`,
    title: `פגישה ${n}`,
    start,
    end,
    colorId: pick(r, [undefined, "3"]),
  };
}

/** One seeded column's props. */
export function seededProps(r: R) {
  return {
    date: new Date(`${pick(r, DAYS)}T00:00:00`),
    tasks: Array.from({ length: Math.floor(r() * 7) }, (_, n) =>
      seededTask(r, n),
    ),
    calendarEvents:
      r() < 0.2
        ? undefined
        : Array.from({ length: Math.floor(r() * 5) }, (_, n) =>
            seededEvent(r, n),
          ),
    hasEventClick: r() < 0.7,
    hasSlotDouble: r() < 0.7,
    hasDuration: r() < 0.6,
  };
}

/** Seeds which drop targets are hovered and which events are being dragged. */
export function seedDnd(r: R): void {
  dnd.over = new Set(
    r() < 0.3
      ? ["2026-12-10T00:00:00.000Z", "2026-12-10T00:00:00.000Z_08:30"]
      : [],
  );
  dnd.dragging = new Set(
    r() < 0.3 ? ["calendar-event-e-0", "calendar-event-e-1"] : [],
  );
  dnd.transforms =
    r() < 0.4
      ? {
          "calendar-event-e-0": { x: 3, y: -7 },
          "calendar-event-e-2": { x: 0, y: 12 },
        }
      : {};
}
