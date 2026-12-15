import type { ShareDb } from "./http.ts";

type Row = Record<string, unknown>;

/** A write the handler made: the table, the operation and its values. */
export type FakeWrite = {
  table: string;
  op: "update" | "upsert" | "delete";
  values?: Row;
  filters: Array<[string, unknown]>;
};

/** A column value, reading `col->>key` from a JSON column the way PostgREST does. */
function valueOf(row: Row, column: string): unknown {
  const [col, key] = column.split("->>");
  if (!key) {
    return row[col];
  }
  const json = row[col];
  return json && typeof json === "object" ? (json as Row)[key] : undefined;
}

/** A PostgREST-shaped query over in-memory rows that records its writes. */
function fakeQuery(table: string, rows: Array<Row>, writes: Array<FakeWrite>) {
  let current = rows;
  let write: FakeWrite | null = null;
  const filters: Array<[string, unknown]> = [];
  const builder = {
    select: () => builder,
    order: () => builder,
    limit: (n: number) => {
      current = current.slice(0, n);
      return builder;
    },
    range: (from: number, to: number) => {
      current = current.slice(from, to + 1);
      return builder;
    },
    eq(column: string, value: unknown) {
      filters.push([column, value]);
      current = current.filter((row) => valueOf(row, column) === value);
      return builder;
    },
    in(column: string, values: Array<unknown>) {
      current = current.filter((row) => values.includes(valueOf(row, column)));
      return builder;
    },
    update(values: Row) {
      write = { table, op: "update", values, filters };
      writes.push(write);
      return builder;
    },
    upsert(values: Row) {
      writes.push({ table, op: "upsert", values, filters });
      return builder;
    },
    delete() {
      writes.push({ table, op: "delete", filters });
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
  return { db: client as unknown as ShareDb, writes };
}

export const TENANT_ID = "aaaaaaaa-0000-4000-8000-000000000001";

export const TABLE_ID = "cccccccc-0000-4000-8000-000000000003";

/** An active share of a Facebook table with three dated rows and one undated. */
export function facebookShareTables(): Record<string, Array<Row>> {
  const table = {
    id: TABLE_ID,
    name: "דוח פייסבוק",
    tenant_id: TENANT_ID,
    client_id: null,
    integration_type: "facebook",
    category: null,
    integration_settings: { manual_roi: { closures: 1 }, access_token: "x" },
  };
  return {
    table_shares: [
      {
        share_token: "good",
        is_active: true,
        table_id: TABLE_ID,
        crm_tables: table,
      },
      {
        share_token: "off",
        is_active: false,
        table_id: TABLE_ID,
        crm_tables: table,
      },
    ],
    crm_tables: [table],
    crm_fields: [{ id: "f1", table_id: TABLE_ID, name: "date" }],
    crm_records: [
      { id: "r1", table_id: TABLE_ID, data: { date: "2026-11-01" } },
      { id: "r2", table_id: TABLE_ID, data: { date: "2026-11-15" } },
      { id: "r3", table_id: TABLE_ID, data: { date: "2026-12-01" } },
      { id: "r4", table_id: TABLE_ID, data: {} },
    ],
  };
}
