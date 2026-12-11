import type { Db } from "./clients.ts";
import { USER_ID } from "./tables.test-fixture.ts";

type Row = Record<string, unknown>;

/** A write a client made. */
export type FakeWrite = {
  client: "user" | "admin";
  table: string;
  op: "insert" | "update" | "delete";
  values?: Row;
};

/** How the fake user client behaves. */
export type FakeOptions = {
  userId?: string | null;
  /** RLS refuses the user's inserts. */
  denyInsert?: boolean;
  /** RLS hides every row from the user's updates. */
  denyUpdate?: boolean;
  rpc?: Record<string, unknown>;
};

/** A column value, reading `col->>key` from a JSON column. */
function valueOf(row: Row, column: string): unknown {
  const [col, key] = column.split("->>");
  if (!key) {
    return row[col];
  }
  const json = row[col];
  return json && typeof json === "object" ? (json as Row)[key] : undefined;
}

/** Whether a row passes one `col.eq.x` or `col.is.null` term of an or(). */
function matchesTerm(row: Row, term: string): boolean {
  const isNull = term.match(/^(.+)\.is\.null$/);
  if (isNull) {
    return valueOf(row, isNull[1]) == null;
  }
  const [column, value] = term.split(".eq.");
  return valueOf(row, column) === value;
}

/** A PostgREST-shaped query over in-memory rows. */
function fakeQuery(
  name: "user" | "admin",
  table: string,
  store: Record<string, Array<Row>>,
  writes: Array<FakeWrite>,
  options: FakeOptions,
) {
  let current = store[table] ?? [];
  let pending: { op: "update" | "delete" | "insert"; values?: Row } | null =
    null;
  function filter(keep: (row: Row) => boolean) {
    current = current.filter(keep);
    return builder;
  }
  function settle() {
    if (!pending) {
      return { data: current, error: null };
    }
    if (pending.op === "insert") {
      if (name === "user" && options.denyInsert) {
        return { data: null, error: { message: "rls insert" } };
      }
      const row = { id: `new-${writes.length}`, ...pending.values };
      writes.push({
        client: name,
        table,
        op: "insert",
        values: pending.values,
      });
      return { data: [row], error: null };
    }
    const hidden = name === "user" && options.denyUpdate;
    const targets = hidden ? [] : current;
    if (targets.length > 0) {
      writes.push({
        client: name,
        table,
        op: pending.op,
        values: pending.values,
      });
    }
    const data = targets.map((row) => ({ ...row, ...pending?.values }));
    return { data, error: null };
  }
  function one(strict: boolean) {
    const { data, error } = settle();
    if (error) {
      return Promise.resolve({ data: null, error });
    }
    const rows = data ?? [];
    if (strict && rows.length !== 1) {
      return Promise.resolve({ data: null, error: { message: "not one row" } });
    }
    return Promise.resolve({ data: rows[0] ?? null, error: null });
  }
  const builder = {
    select: () => builder,
    order: () => builder,
    limit: () => builder,
    eq: (c: string, v: unknown) => filter((row) => valueOf(row, c) === v),
    neq: (c: string, v: unknown) => filter((row) => valueOf(row, c) !== v),
    in: (c: string, vs: Array<unknown>) =>
      filter((row) => vs.includes(valueOf(row, c))),
    or: (expr: string) =>
      filter((row) => expr.split(",").some((t) => matchesTerm(row, t))),
    insert(values: Row) {
      pending = { op: "insert", values };
      return builder;
    },
    update(values: Row) {
      pending = { op: "update", values };
      return builder;
    },
    delete() {
      pending = { op: "delete" };
      return builder;
    },
    single: () => one(true),
    maybeSingle: () => one(false),
    then<T>(resolve: (value: unknown) => T) {
      return Promise.resolve(settle()).then(resolve);
    },
  };
  return builder;
}

/** The user's and the service role's clients over the same in-memory tables. */
export function fakeClients(
  store: Record<string, Array<Row>>,
  options: FakeOptions = {},
) {
  const writes: Array<FakeWrite> = [];
  function make(name: "user" | "admin") {
    return {
      from: (table: string) => fakeQuery(name, table, store, writes, options),
      rpc: (fn: string) =>
        Promise.resolve(
          fn in (options.rpc ?? {})
            ? { data: options.rpc?.[fn], error: null }
            : { data: null, error: { message: `no rpc ${fn}` } },
        ),
      auth: {
        getUser: () =>
          Promise.resolve(
            options.userId === null
              ? { data: { user: null }, error: { message: "no session" } }
              : {
                  data: { user: { id: options.userId ?? USER_ID } },
                  error: null,
                },
          ),
      },
    };
  }
  return {
    user: make("user") as unknown as Db,
    admin: make("admin") as unknown as Db,
    writes,
  };
}
