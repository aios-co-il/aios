/**
 * An in-memory stand-in for the few Supabase calls the wa-media code makes: `from(table)` with
 * `select`, `eq`, `gt`, `maybeSingle`, `single`, `insert` and `upsert`, and storage `upload`,
 * `download`, `remove` and `createSignedUrl`. Filters really filter, so a query that leaves out
 * its tenant reads another tenant's rows here too.
 */
import type { DbClient } from "../supabase-clients.ts";

type Row = Record<string, unknown>;

export type FakeDb = {
  sb: DbClient;
  tables: Record<string, Array<Row>>;
  files: Record<string, Uint8Array>;
};

/** A fake client over these rows; files are keyed `<bucket>/<path>`. `onUpload` runs as each
 * upload starts, before its body is read. */
export function fakeDb(
  tables: Record<string, Array<Row>>,
  signBase = "https://ref.supabase.co",
  onUpload?: () => void,
): FakeDb {
  const files: Record<string, Uint8Array> = {};
  const client = {
    from: (table: string) => query((tables[table] ??= [])),
    // tenant_can_use_integration: the tenant's own line, or one listed in `line_shares`.
    rpc(name: string, args: { p_tenant_id: string; p_integration_id: string }) {
      if (name !== "tenant_can_use_integration") {
        return Promise.resolve({
          data: null,
          error: { message: `no rpc ${name}` },
        });
      }
      const line = (tables.tenant_integrations ?? []).find(
        (row) => row.id === args.p_integration_id,
      );
      const shared = (tables.line_shares ?? []).some(
        (row) =>
          row.tenant_id === args.p_tenant_id &&
          row.integration_id === args.p_integration_id,
      );
      return Promise.resolve({
        data: line?.tenant_id === args.p_tenant_id || shared,
        error: null,
      });
    },
    storage: {
      from: (bucket: string) => ({
        upload(path: string, body: Uint8Array | Blob | ReadableStream) {
          onUpload?.();
          return toBytes(body).then(
            (bytes) => {
              files[`${bucket}/${path}`] = bytes;
              return { data: { path }, error: null };
            },
            (cause) => ({ data: null, error: { message: String(cause) } }),
          );
        },
        download(path: string) {
          const bytes = files[`${bucket}/${path}`];
          return Promise.resolve(
            bytes
              ? { data: new Blob([bytes]), error: null }
              : { data: null, error: { message: "not found" } },
          );
        },
        remove(paths: Array<string>) {
          for (const path of paths) {
            delete files[`${bucket}/${path}`];
          }
          return Promise.resolve({ data: [], error: null });
        },
        createSignedUrl(path: string, seconds: number) {
          return Promise.resolve({
            data: {
              signedUrl: `${signBase}/storage/v1/object/sign/${bucket}/${path}?token=t${seconds}`,
            },
            error: null,
          });
        },
      }),
    },
  };

  return { sb: client as unknown as DbClient, tables, files };
}

/** A chainable query over one table's rows. */
function query(rows: Array<Row>) {
  const filters: Array<(row: Row) => boolean> = [];
  let written: Row | null = null;
  /** The rows the query reads: the one it wrote, or those its filters keep. */
  function matches(): Array<Row> {
    return written
      ? [written]
      : rows.filter((row) => filters.every((f) => f(row)));
  }
  const builder = {
    select: () => builder,
    eq(column: string, value: unknown) {
      filters.push((row) => valueAt(row, column) === value);
      return builder;
    },
    limit: () => builder,
    gt(column: string, value: string) {
      filters.push((row) => String(row[column]) > value);
      return builder;
    },
    insert(row: Row) {
      rows.push(row);
      written = { id: crypto.randomUUID(), ...row };
      return builder;
    },
    upsert(row: Row, options: { onConflict: string }) {
      const keys = options.onConflict.split(",");
      const at = rows.findIndex((r) => keys.every((k) => r[k] === row[k]));
      if (at >= 0) {
        rows[at] = { ...rows[at], ...row };
      } else {
        rows.push(row);
      }
      return Promise.resolve({ data: null, error: null });
    },
    maybeSingle: () =>
      Promise.resolve({ data: matches()[0] ?? null, error: null }),
    single: () => Promise.resolve({ data: matches()[0] ?? null, error: null }),
  };

  return builder;
}

/** A column's value; `a->>b` reads key `b` of the JSON column `a`. */
function valueAt(row: Row, column: string): unknown {
  const [name, key] = column.split("->>");
  if (key === undefined) {
    return row[name];
  }
  const json = row[name];

  return typeof json === "object" && json !== null
    ? (json as Row)[key]
    : undefined;
}

/** The bytes of an upload body. */
async function toBytes(
  body: Uint8Array | Blob | ReadableStream,
): Promise<Uint8Array> {
  return body instanceof Uint8Array
    ? body
    : new Uint8Array(await new Response(body).arrayBuffer());
}
