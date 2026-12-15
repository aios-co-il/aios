import type { Db } from "./clients.ts";

export const USER_ID = "user-1";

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
  /** Every insert fails, as an RLS refusal would. */
  failInsert?: boolean;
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
      if (options.failInsert) {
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
    if (current.length > 0) {
      writes.push({
        client: name,
        table,
        op: pending.op,
        values: pending.values,
      });
    }
    const data = current.map((row) => ({ ...row, ...pending?.values }));
    return { data, error: null };
  }
  function one() {
    const { data, error } = settle();
    if (error) {
      return Promise.resolve({ data: null, error });
    }
    const rows = data ?? [];
    if (rows.length !== 1) {
      return Promise.resolve({ data: null, error: { message: "not one row" } });
    }
    return Promise.resolve({ data: rows[0] ?? null, error: null });
  }
  const builder = {
    select: () => builder,
    order: () => builder,
    eq: (c: string, v: unknown) => filter((row) => valueOf(row, c) === v),
    or: (expr: string) => {
      const terms = expr.split(",");
      // Date and level filters are not modelled: such an or() keeps every row.
      if (!terms.every((t) => /\.(eq\.|is\.null$)/.test(t))) {
        return builder;
      }
      return filter((row) => terms.some((t) => matchesTerm(row, t)));
    },
    range: (from: number, to: number) => {
      current = current.slice(from, to + 1);
      return builder;
    },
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
    single: () => one(),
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
