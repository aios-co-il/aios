import type { Db } from "./clients.ts";

type Row = Record<string, unknown>;

/** A call the fake client received: table, operation and its arguments. */
export type FakeCall = { table: string; op: string; args: Array<unknown> };

/** How the fake client answers. */
export type FakeOptions = {
  signedIn?: boolean;
  /** The error every insert, update or delete returns. */
  writeError?: Row;
  /** The error a read of this table returns. */
  readError?: Record<string, Row>;
};

/** A user client over in-memory tables that records every call. */
export function fakeClient(
  store: Record<string, Array<Row>>,
  options: FakeOptions = {},
) {
  const calls: Array<FakeCall> = [];
  const client = {
    from: (table: string) => fakeQuery(table, store, calls, options),
    auth: {
      getUser: () =>
        Promise.resolve(
          options.signedIn === false
            ? { data: { user: null }, error: { message: "no session" } }
            : { data: { user: { id: "user-1" } }, error: null },
        ),
    },
  };
  return { db: client as unknown as Db, calls };
}

/** A PostgREST-shaped query over one in-memory table. */
function fakeQuery(
  table: string,
  store: Record<string, Array<Row>>,
  calls: Array<FakeCall>,
  options: FakeOptions,
) {
  let rows = store[table] ?? [];
  let write: Row | null = null;
  function record(op: string, args: Array<unknown>) {
    calls.push({ table, op, args });
    return builder;
  }
  function settle() {
    if (write) {
      return options.writeError
        ? { data: null, error: options.writeError }
        : { data: [{ id: "f-new", ...write }], error: null };
    }
    const error = options.readError?.[table];
    return error ? { data: null, error } : { data: rows, error: null };
  }
  const builder = {
    select: (...args: Array<unknown>) => record("select", args),
    order: (...args: Array<unknown>) => record("order", args),
    eq(column: string, value: unknown) {
      rows = rows.filter((row) => row[column] === value);
      return record("eq", [column, value]);
    },
    insert(values: Row) {
      write = values;
      return record("insert", [values]);
    },
    update(values: Row) {
      write = values;
      return record("update", [values]);
    },
    delete() {
      write = {};
      return record("delete", []);
    },
    single() {
      const { data, error } = settle();
      if (error) {
        return Promise.resolve({ data: null, error });
      }
      const one = data?.length === 1 ? data[0] : null;
      return Promise.resolve(
        one
          ? { data: one, error: null }
          : { data: null, error: { message: "not one row" } },
      );
    },
    then<T>(resolve: (value: unknown) => T) {
      return Promise.resolve(settle()).then(resolve);
    },
  };
  return builder;
}
