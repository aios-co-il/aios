import type { DashboardDb } from "./http.ts";

type Row = Record<string, unknown>;

/** A write the handler made. */
export type FakeWrite = { table: string; values: Row };

/** A column value, reading `col->>key` from a JSON column the way PostgREST does. */
function valueOf(row: Row, column: string): unknown {
  const [col, key] = column.split("->>");
  if (!key) {
    return row[col];
  }
  const json = row[col];
  return json && typeof json === "object" ? (json as Row)[key] : undefined;
}

/**
 * A PostgREST-shaped query over in-memory rows. eq and in filter; or, gte,
 * lte and not are accepted and ignored, so window filters keep every row.
 */
function fakeQuery(table: string, rows: Array<Row>, writes: Array<FakeWrite>) {
  let current = rows;
  const builder = {
    select: () => builder,
    order: () => builder,
    or: () => builder,
    gte: () => builder,
    lte: () => builder,
    not: () => builder,
    limit: (n: number) => {
      current = current.slice(0, n);
      return builder;
    },
    range: (from: number, to: number) => {
      current = current.slice(from, to + 1);
      return builder;
    },
    eq(column: string, value: unknown) {
      current = current.filter((row) => valueOf(row, column) === value);
      return builder;
    },
    in(column: string, values: Array<unknown>) {
      current = current.filter((row) => values.includes(valueOf(row, column)));
      return builder;
    },
    update(values: Row) {
      writes.push({ table, values });
      return builder;
    },
    single: () =>
      Promise.resolve(
        current.length === 1
          ? { data: current[0], error: null }
          : { data: null, error: { message: "not one row" } },
      ),
    maybeSingle: () =>
      Promise.resolve({ data: current[0] ?? null, error: null }),
    then<T>(resolve: (value: { data: Array<Row>; error: null }) => T) {
      return Promise.resolve({ data: current, error: null }).then(resolve);
    },
  };
  return builder;
}

/** A service-role client over in-memory tables; `writes` collects every write. */
export function fakeDb(tables: Record<string, Array<Row>>) {
  const writes: Array<FakeWrite> = [];
  const client = {
    from: (table: string) => fakeQuery(table, tables[table] ?? [], writes),
  };
  return { db: client as unknown as DashboardDb, writes };
}
