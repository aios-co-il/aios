/** Seeded props and a call log for the tasks toolbar filters' characterization test. */
import type { TaskPeriodFilter, TaskRelatedKind } from "@/lib/taskFilters";
import { TASK_PERIOD_OPTIONS } from "@/lib/taskFilters";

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

/** Everything the callbacks saw in one run, in order. */
export const out = { log: [] as Array<string> };

const CAMPAIGNERS = [
  { id: "c-1", full_name: "דנה לוי" },
  { id: "c-2", full_name: "רון" },
  { id: "c-3", full_name: "" },
];

const CLIENTS = [
  { id: "cl-1", name: "אקמה" },
  { id: "cl-2", name: "בטא כושר" },
  { id: "cl-3", name: "" },
];

const LEADS = [
  {
    id: "l-1",
    company_name: "גמא",
    contact_name: "יוסי",
    created_at: "2026-11-02T12:00:00Z",
  },
  {
    id: "l-2",
    company_name: null,
    contact_name: " מיכל ",
    created_at: "2026-11-05T12:00:00Z",
  },
  { id: "l-3", company_name: null, contact_name: null, created_at: "" },
  {
    id: "l-4",
    company_name: "  ",
    contact_name: "אבי",
    created_at: "not a date",
  },
  {
    id: "l-5",
    company_name: "דלתא",
    contact_name: null,
    created_at: "2026-11-05T12:00:00Z",
  },
];

export type ToolbarWorld = {
  layout: "inline" | "stacked" | undefined;
  campaignerFilter: string;
  campaignerFilterDisabled: boolean | undefined;
  campaignersList: typeof CAMPAIGNERS;
  relatedKind: TaskRelatedKind;
  relatedId: string;
  relatedLabel: string;
  clientsList: typeof CLIENTS;
  leadsList: typeof LEADS;
  period: TaskPeriodFilter;
  hasSave: boolean;
  saveDisabled: boolean | undefined;
  controlled: boolean;
};

const KINDS: Array<TaskRelatedKind> = ["all", "none", "client", "lead"];

/** The seeded props for one run. */
export function seededWorld(r: () => number): ToolbarWorld {
  const relatedKind = pick(r, KINDS);
  const ids: Record<string, Array<string>> = {
    all: [""],
    none: ["", "cl-2"],
    client: ["cl-1", "cl-2", "cl-9"],
    lead: ["l-1", "l-2", "l-9", "cl-1"],
  };
  return {
    layout: pick(r, ["inline", "stacked", undefined] as const),
    campaignerFilter: pick(r, ["mine_assigned", "mine", "all", "c-2"]),
    campaignerFilterDisabled: pick(r, [true, false, undefined]),
    campaignersList: CAMPAIGNERS.filter(() => r() < 0.6),
    relatedKind,
    relatedId: pick(r, ids[relatedKind]),
    relatedLabel: pick(r, ["", "שם שמור", "ללא שיוך"]),
    clientsList: CLIENTS.filter(() => r() < 0.7),
    leadsList: LEADS.filter(() => r() < 0.7),
    period: pick(r, TASK_PERIOD_OPTIONS).value as TaskPeriodFilter,
    hasSave: r() < 0.7,
    saveDisabled: pick(r, [true, false, undefined]),
    controlled: r() < 0.7,
  };
}
