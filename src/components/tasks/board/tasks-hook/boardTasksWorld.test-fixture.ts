/** Logging fakes and seeded options for the useBoardTasks characterization test. */
import type { Task } from "../../taskTypes";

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

/** The run's state: randomness, the call log and held fetches. */
export const world = {
  r: (() => 0) as () => number,
  log: [] as Array<string>,
  held: [] as Array<{ settle: () => void }>,
};

function ids(rows: Array<{ id: string }> | null | undefined): string {
  return rows ? rows.map((t) => t.id).join(",") : String(rows);
}

function seededRows(r: () => number): Array<Task> {
  const n = Math.floor(r() * 6);
  return Array.from({ length: n }, () => {
    const k = Math.floor(r() * 9);
    return {
      id: `t${k}`,
      agency_id: pick(r, [null, "ag1"]),
      status: pick(r, ["todo", "done"]),
      campaigner_id: pick(r, [null, "c1"]),
      client_id: pick(r, [null, "cl1"]),
      duration_minutes: pick(r, [null, 30]),
    } as Task;
  });
}

/** The fake fetch: logs its input, then answers now, later, or with an error. */
export function fakeFetchBoardTasks(input: Record<string, unknown>) {
  world.log.push(`fetch ${JSON.stringify(input)}`);
  const r = world.r;
  const rows = seededRows(r);
  const fail = r() < 0.15;
  function answer(): Promise<Array<Task>> {
    return fail
      ? Promise.reject(new Error("fetch broke"))
      : Promise.resolve(rows);
  }
  if (r() < 0.5) {
    return answer();
  }
  return new Promise<Array<Task>>((resolve, reject) => {
    world.held.push({ settle: () => void answer().then(resolve, reject) });
  });
}

/** The fake view filter: logs its options and keeps rows by a rule they decide. */
export function fakeFilterBoardViewTasks(
  rows: Array<Task>,
  options: Record<string, unknown>,
): Array<Task> {
  const key = JSON.stringify(options);
  world.log.push(`filter ${ids(rows)} ${key}`);
  const drop = key.length % 3;
  return rows.filter((t) => Number(t.id.slice(1)) % 3 !== drop);
}

/** The fake sync: logs its input and keeps the previous rows while fetching. */
export function fakeSync(input: {
  isFetching: boolean;
  fetchedTasks: Array<Task> | undefined | null;
  previousLocal: Array<Task>;
  selectedAgency: string | null | undefined;
  applyCampaignerFilter?: (tasks: Array<Task>) => Array<Task>;
}): Array<Task> {
  world.log.push(
    `sync ${String(input.isFetching)} ${ids(input.fetchedTasks)} ${ids(input.previousLocal)} ${String(input.selectedAgency)}`,
  );
  const base = input.isFetching
    ? input.previousLocal
    : (input.fetchedTasks ?? []);
  return input.applyCampaignerFilter ? input.applyCampaignerFilter(base) : base;
}

/** The fake view-as reset: logs the options it gets. */
export function fakeViewAsReset(input: Record<string, unknown>): void {
  world.log.push(
    `viewAs ${String(input.isViewingAs)} ${String(input.viewAsUserId)} ${String(input.tenantId)} ${typeof input.setLocalTasks}`,
  );
}
