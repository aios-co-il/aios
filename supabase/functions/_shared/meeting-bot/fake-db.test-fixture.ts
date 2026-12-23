// In-memory stand-in for the supabase-js calls the meeting-bot finalize and its
// ingest claim make: select/update/upsert with eq/neq, single/maybeSingle. Updates
// apply to the stored rows, so a compare-and-swap behaves like it does in SQL.

import type { DbClient } from "../supabase-clients.ts";

export type Row = Record<string, unknown>;

export interface FakeCall {
  table: string;
  op: "select" | "update" | "upsert";
  values?: Row;
}

export interface FakeDb {
  tables: Record<string, Array<Row>>;
  calls: Array<FakeCall>;
  /** Runs after each query, to simulate a concurrent writer. */
  afterQuery?: (call: FakeCall) => void;
}

type Result = { data: unknown; error: { message: string } | null };

/** A fake database over `tables`. */
export function createFakeDb(tables: Record<string, Array<Row>>): FakeDb {
  return { tables, calls: [] };
}

/** A client over `db`; the cast is the test seam the finalize code accepts. */
export function fakeClient(db: FakeDb): DbClient {
  return {
    from: (table: string) => new FakeQuery(db, table),
    storage: {
      from: () => ({
        createSignedUrl: (path: string) =>
          Promise.resolve({
            data: { signedUrl: `https://storage.test/${path}` },
            error: null,
          }),
        download: () =>
          Promise.resolve({
            data: null,
            error: { message: "not found" },
          }),
      }),
    },
  } as unknown as DbClient;
}

class FakeQuery implements PromiseLike<Result> {
  private op: FakeCall["op"] = "select";
  private values: Row | undefined;
  private predicates: Array<(row: Row) => boolean> = [];
  private conflict: { onConflict: string; ignoreDuplicates?: boolean } = {
    onConflict: "",
  };
  private mode: "many" | "maybe" | "one" = "many";
  private db: FakeDb;
  private table: string;

  constructor(db: FakeDb, table: string) {
    this.db = db;
    this.table = table;
  }

  // Column lists do not matter here: every query sees whole rows.
  select() {
    return this;
  }

  update(values: Row) {
    this.op = "update";
    this.values = values;
    return this;
  }

  upsert(
    values: Row,
    opts: { onConflict: string; ignoreDuplicates?: boolean },
  ) {
    this.op = "upsert";
    this.values = values;
    this.conflict = opts;
    return this;
  }

  eq(column: string, value: unknown) {
    this.predicates.push((row) => row[column] === value);
    return this;
  }

  // SQL `<>` never matches a null, and neither does this.
  neq(column: string, value: unknown) {
    this.predicates.push((row) => row[column] != null && row[column] !== value);
    return this;
  }

  // Filter strings are not parsed: callers re-check the rows (pickCarmenAgent).
  or() {
    return this;
  }

  limit() {
    return this;
  }

  order() {
    return this;
  }

  not(column: string, _operator: "is", value: null) {
    this.predicates.push((row) => (row[column] ?? null) !== value);
    return this;
  }

  maybeSingle() {
    this.mode = "maybe";
    return this;
  }

  single() {
    this.mode = "one";
    return this;
  }

  then<A = Result, B = never>(
    onFulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve(this.run()).then(onFulfilled, onRejected);
  }

  /** Inserts or updates the row; like SQL, returns nothing for an ignored duplicate. */
  private applyUpsert(rows: Array<Row>): Array<Row> {
    const values = this.values ?? {};
    const keys = this.conflict.onConflict.split(",");
    const existing = rows.find((row) =>
      keys.every((key) => row[key] === values[key]),
    );
    if (!existing) {
      rows.push({ ...values });
      return rows.slice(-1);
    }
    if (this.conflict.ignoreDuplicates) {
      return [];
    }
    Object.assign(existing, values);
    return [existing];
  }

  private run(): Result {
    const rows = (this.db.tables[this.table] ??= []);
    const matched =
      this.op === "upsert"
        ? this.applyUpsert(rows)
        : rows.filter((row) => this.predicates.every((p) => p(row)));
    if (this.op === "update") {
      matched.forEach((row) => Object.assign(row, this.values));
    }
    const call: FakeCall = {
      table: this.table,
      op: this.op,
      values: this.values,
    };
    this.db.calls.push(call);
    const copies = matched.map((row) => ({ ...row }));
    this.db.afterQuery?.(call);
    if (this.mode === "many") {
      return { data: copies, error: null };
    }
    if (this.mode === "one" && copies.length !== 1) {
      return {
        data: null,
        error: { message: `expected one row, got ${copies.length}` },
      };
    }
    return { data: copies[0] ?? null, error: null };
  }
}
