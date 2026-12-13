/** An in-memory `custom_fields` table behind a fake Supabase, with held calls, for the lead table columns dialog's characterization test. */

export type Row = {
  id: string;
  tenant_id: string;
  entity_type: string;
  field_key: string;
  field_label: string;
  field_type: string;
  is_required: boolean;
  is_visible: boolean;
  options: unknown;
  sort_order: number;
};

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

function project(row: Row, cols: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const col of cols.split(",").map((c) => c.trim())) {
    out[col] = row[col as keyof Row];
  }
  return out;
}

function matches(row: Row, ops: Array<Op>): boolean {
  return ops
    .filter((op) => op.name === "eq")
    .every((op) => row[op.args[0] as keyof Row] === op.args[1]);
}

function readRows(ops: Array<Op>): Array<Record<string, unknown>> {
  const cols = String(ops.find((op) => op.name === "select")?.args[0]);
  const rows = db.rows.filter((row) => matches(row, ops));
  const order = ops.find((op) => op.name === "order");
  if (order) {
    const col = order.args[0] as keyof Row;
    rows.sort((a, b) => Number(a[col]) - Number(b[col]));
  }
  return rows.map((row) => project(row, cols));
}

function write(ops: Array<Op>): void {
  const update = ops.find((op) => op.name === "update");
  if (update) {
    for (const row of db.rows.filter((x) => matches(x, ops))) {
      Object.assign(row, update.args[0]);
    }
    return;
  }
  const insert = ops.find((op) => op.name === "insert");
  const values = insert?.args[0] as Partial<Row>;
  db.rows.push({
    id: `new-${db.nextId++}`,
    options: null,
    sort_order: 99,
    ...values,
  } as Row);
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
  for (const name of ["select", "eq", "order", "update", "insert"]) {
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
