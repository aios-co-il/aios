/** Seeded props, a fake Supabase with held writes, and steps for the clients multi-select toolbar's characterization test. */
import { act, fireEvent } from "@testing-library/react";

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

type Result = { data: unknown; error: { message: string } | null };

/** The world the fake Supabase reads from, reset per run. */
export const world = {
  r: (() => 0) as () => number,
  log: [] as Array<string>,
  held: [] as Array<{ label: string; release: () => void }>,
};

function seededResult(table: string): Result {
  const r = world.r;
  if (r() < 0.2) {
    return { data: null, error: { message: `${table} failed` } };
  }
  if (table !== "agencies") {
    return { data: null, error: null };
  }
  const n = Math.floor(r() * 5);
  return {
    data: Array.from({ length: n }, (_, i) => ({
      id: `ag-${i}-${Math.floor(r() * 3)}`,
      name: pick(r, ["אלפא", "Beta", "גמא", ""]),
    })),
    error: null,
  };
}

function settleCall(label: string, table: string): Promise<Result> {
  const result = seededResult(table);
  if (world.r() < 0.5) {
    world.log.push(`${label} -> ${JSON.stringify(result)}`);
    return Promise.resolve(result);
  }
  return new Promise((resolve) => {
    world.held.push({
      label,
      release: () => {
        world.log.push(`release ${label} -> ${JSON.stringify(result)}`);
        resolve(result);
      },
    });
  });
}

/** The fake `supabase.from`, logging every chain. */
export function fakeFrom(table: string) {
  const ops: Array<string> = [];
  function label(): string {
    return `${table}.${ops.join(".")}`;
  }
  function chain(): Record<string, unknown> {
    return {
      select: (cols: string) => (ops.push(`select(${cols})`), chain()),
      eq: (c: string, v: unknown) => (
        ops.push(`eq(${c},${String(v)})`),
        chain()
      ),
      order: (c: string) => (
        ops.push(`order(${c})`),
        settleCall(label(), table)
      ),
      update: (v: unknown) => (
        ops.push(`update(${JSON.stringify(v)})`),
        chain()
      ),
      delete: () => (ops.push("delete()"), chain()),
      in: (c: string, v: unknown) => (
        ops.push(`in(${c},${JSON.stringify(v)})`),
        settleCall(label(), table)
      ),
    };
  }
  return chain();
}

const IDS = ["c1", "c2", "c3", "c4", "c5"];

export type ToolbarProps = {
  selectedIds: Array<string>;
  totalCount: number;
  tenantId?: string | null;
  withSelectAll: boolean;
};

/** Seeded toolbar props. */
export function seededProps(r: () => number): ToolbarProps {
  return {
    selectedIds: IDS.filter(() => r() < 0.4),
    totalCount: Math.floor(r() * 9),
    tenantId: pick(r, ["t1", "t2", null, undefined]),
    withSelectAll: r() < 0.6,
  };
}

/** Plays one seeded step and returns what it did. */
export function step(r: () => number, reprop: () => void): string {
  const roll = r();
  if (roll < 0.12 && world.held.length > 0) {
    const i = Math.floor(r() * world.held.length);
    const [held] = world.held.splice(i, 1);
    act(() => held.release());
    return `release ${i}`;
  }
  if (roll < 0.17) {
    act(() => reprop());
    return "reprop";
  }
  if (roll < 0.21) {
    const target = document.activeElement ?? document.body;
    fireEvent.keyDown(target, { key: "Escape" });
    return "escape";
  }
  const clickable = Array.from(
    document.body.querySelectorAll<HTMLElement>("button, .cursor-pointer"),
  );
  if (clickable.length === 0) {
    return "nothing";
  }
  const i = Math.floor(r() * clickable.length);
  fireEvent.click(clickable[i]);
  return `click ${i} ${clickable[i].textContent ?? ""}`;
}
