/** An in-memory `task_checklist_items` table behind a fake Supabase, with held calls, for the task checklist's characterization test. */

export type Row = Record<string, unknown> & { id: string };

/** The run's state: seeded randomness, rows, call log and held calls. */
export const db = {
  r: (() => 0) as () => number,
  rows: [] as Array<Row>,
  log: [] as Array<string>,
  held: [] as Array<{ label: string; release: () => void }>,
  nextId: 0,
};

type Op = { name: string; args: Array<unknown> };
type Result = { data: unknown; error: { message: string } | null };

function matches(row: Row, ops: Array<Op>): boolean {
  return ops
    .filter((op) => op.name === "eq")
    .every((op) => row[op.args[0] as string] === op.args[1]);
}

function compare(a: Row, b: Row, orders: Array<Op>): number {
  for (const op of orders) {
    const col = op.args[0] as string;
    const asc = (op.args[1] as { ascending?: boolean })?.ascending !== false;
    const x = String(a[col] ?? "");
    const y = String(b[col] ?? "");
    const diff =
      typeof a[col] === "number"
        ? Number(a[col]) - Number(b[col])
        : x.localeCompare(y);
    if (diff !== 0) {
      return asc ? diff : -diff;
    }
  }
  return 0;
}

function readRows(ops: Array<Op>): Array<Record<string, unknown>> {
  const cols = String(ops.find((op) => op.name === "select")?.args[0])
    .split(",")
    .map((c) => c.trim());
  const orders = ops.filter((op) => op.name === "order");
  return db.rows
    .filter((row) => matches(row, ops))
    .sort((a, b) => compare(a, b, orders))
    .map((row) => Object.fromEntries(cols.map((c) => [c, row[c]])));
}

function write(ops: Array<Op>): void {
  const update = ops.find((op) => op.name === "update");
  if (update) {
    for (const row of db.rows.filter((x) => matches(x, ops))) {
      Object.assign(row, update.args[0]);
    }
    return;
  }
  if (ops.some((op) => op.name === "delete")) {
    db.rows = db.rows.filter((row) => !matches(row, ops));
    return;
  }
  const values = ops.find((op) => op.name === "insert")
    ?.args[0] as Partial<Row>;
  const n = db.nextId++;
  db.rows.push({
    id: `new-${n}`,
    is_done: false,
    created_at: `2026-12-12T00:00:${String(n).padStart(2, "0")}`,
    ...values,
  });
}

function run(ops: Array<Op>): Result {
  if (db.r() < 0.15) {
    return { data: null, error: { message: "db down" } };
  }
  if (ops.some((op) => op.name === "select")) {
    return { data: readRows(ops), error: null };
  }
  write(ops);
  return { data: null, error: null };
}

function settle(label: string, ops: Array<Op>): Promise<Result> {
  if (db.r() < 0.6) {
    const result = run(ops);
    db.log.push(`${label} -> ${JSON.stringify(result)}`);
    return Promise.resolve(result);
  }
  return new Promise((resolve) => {
    db.held.push({
      label,
      release: () => {
        const result = run(ops);
        db.log.push(`release ${label} -> ${JSON.stringify(result)}`);
        resolve(result);
      },
    });
  });
}

/** The fake `supabase.from`: a chain that runs against `db` when awaited. */
export function fakeFrom(table: string) {
  const ops: Array<Op> = [];
  let pending: Promise<Result> | null = null;
  const chain: Record<string, unknown> = {};
  for (const name of ["select", "eq", "order", "update", "insert", "delete"]) {
    chain[name] = (...args: Array<unknown>) => {
      ops.push({ name, args });
      return chain;
    };
  }
  chain.then = (ok: (v: Result) => unknown, fail?: (e: unknown) => unknown) => {
    const label = `${table}.${ops.map((o) => `${o.name}(${JSON.stringify(o.args)})`).join(".")}`;
    pending ??= settle(label, ops);
    return pending.then(ok, fail);
  };
  return chain;
}
