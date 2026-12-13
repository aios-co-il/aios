/** Seeded tasks and page settings for the tasks chat view's characterization test. */
import type { OpenClosedFilter } from "@/lib/taskFilters";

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

/** Everything the stubs and the page saw in one run, in order. */
export const out = { log: [] as Array<string> };

/** What the mocked hooks answer. */
export const state = { mobile: false };

export type ChatWorld = {
  mobile: boolean;
  tasks: Array<Record<string, unknown>>;
  selectedTaskId: string | null;
  openClosed: OpenClosedFilter | undefined;
  hasFilterChange: boolean;
  showAllRecurring: boolean | undefined;
  hasRecurring: boolean;
  controlledSearch: boolean;
  listSearch: string | undefined;
  hideListSearch: boolean | undefined;
  hasAddTask: boolean;
  hasBacklog: boolean;
  isLoading: boolean | undefined;
};

/** One seeded task. */
export function seededTask(r: R, n: number): Record<string, unknown> {
  return {
    id: `t-${n}`,
    title: pick(r, ["דוח חודשי", "שיחה עם דנה", "Report", null, "לקוח חדש"]),
    notes: pick(r, [null, "", "לזכור את דנה", "zz notes"]),
    status: pick(r, ["todo", "todo", "in_progress", "done"]),
    priority: pick(r, [0, 1, 2, 3]),
    due_date: pick(r, [null, "2026-12-08", "2026-12-10", "2026-12-14"]),
    target_date: pick(r, [undefined, null, "2026-12-09", "2026-12-20"]),
    created_at: `2026-11-${String(10 + (n % 15)).padStart(2, "0")}T08:00:00Z`,
    clients: pick(r, [null, { name: "לקוח א" }, { name: "Acme" }]),
    leads: pick(r, [null, { company_name: "גמא", contact_name: "דנה" }]),
    campaigners: pick(r, [null, { full_name: "רון" }]),
    creator_name: pick(r, [undefined, null, "אבי"]),
    google_calendar_event_id: pick(r, [undefined, null, `g-${n}`]),
  };
}

/** The seeded page around the chat view for one run. */
export function seededWorld(r: R): ChatWorld {
  const count = Math.floor(r() * 7);
  const tasks = Array.from({ length: count }, (_, n) => seededTask(r, n));
  return {
    mobile: r() < 0.3,
    tasks,
    selectedTaskId: pick(r, [null, "t-0", "t-2", "gone"]),
    openClosed: pick(r, [undefined, "all", "open", "done"]),
    hasFilterChange: r() < 0.7,
    showAllRecurring: pick(r, [undefined, false, true]),
    hasRecurring: r() < 0.5,
    controlledSearch: r() < 0.5,
    listSearch: pick(r, [undefined, "", "דנה"]),
    hideListSearch: pick(r, [undefined, false, true]),
    hasAddTask: r() < 0.5,
    hasBacklog: r() < 0.5,
    isLoading: pick(r, [undefined, false, true]),
  };
}
