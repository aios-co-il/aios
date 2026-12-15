import { vi } from "vitest";

type Row = Record<string, unknown>;

/**
 * An in-memory PostgREST for the SEO/GEO screen: filters by eq / is / in, returns only the
 * columns a query selects, and records each query so tests can check its tenant filters.
 */
export const seoDb = createSeoDb();

/** Reset the tables to one SEO project of client-1 and two WordPress sites. */
export function seedSeoDb() {
  for (const table of Object.keys(seoDb.tables)) {
    delete seoDb.tables[table];
  }
  for (const table of Object.keys(seoDb.errors)) {
    delete seoDb.errors[table];
  }
  seoDb.calls.length = 0;
  seoDb.invoke.mockReset();
  Object.assign(seoDb.tables, {
    marketing_pipeline_stages: [
      {
        id: "stage-seo-1",
        pipeline_id: "pipeline-seo-1",
        stage_type: "target_seo",
      },
    ],
    marketing_work_items: [
      {
        id: "item-1",
        tenant_id: "tenant-1",
        client_id: "client-1",
        title: "קידום האתר",
        status: "active",
        payload: { department: "seo" },
        current_stage_id: "stage-seo-1",
        updated_at: "2026-10-01T00:00:00Z",
      },
    ],
    seo_geo_programs: [],
    social_media_wordpress_sites: [
      site("site-1", "client-1", "https://one.example", "הבלוג של לקוח 1"),
      site("site-2", "client-2", "https://two.example", "הבלוג של לקוח 2"),
    ],
  });
}

/** One WordPress site row of tenant-1. */
function site(id: string, clientId: string, url: string, name: string): Row {
  return {
    id,
    tenant_id: "tenant-1",
    client_id: clientId,
    site_url: url,
    site_name: name,
  };
}

/** Build the fake database and its query builder. */
function createSeoDb() {
  const tables: Record<string, Array<Row>> = {};
  const errors: Partial<Record<string, Error>> = {};
  const calls: Array<{ table: string; ops: Array<string> }> = [];
  const invoke = vi.fn();
  return { tables, errors, calls, invoke, from };

  /** Start a query on one table. */
  function from(table: string) {
    const filters: Array<(row: Row) => boolean> = [];
    const call = { table, ops: [] as Array<string> };
    calls.push(call);
    let columns: Array<string> | null = null;
    let head = false;
    let insert: Row | null = null;
    let patch: Row | null = null;
    const query = {
      select: (list = "*", options?: { head?: boolean }) => {
        call.ops.push(`select ${list}`);
        columns =
          list === "*" ? null : list.split(",").map((part) => part.trim());
        head = !!options?.head;
        return query;
      },
      insert: (row: Row) => {
        call.ops.push("insert");
        insert = row;
        return query;
      },
      update: (values: Row) => {
        call.ops.push(`update ${JSON.stringify(values)}`);
        patch = values;
        return query;
      },
      eq: (column: string, value: unknown) => {
        call.ops.push(`eq ${column}=${String(value)}`);
        filters.push((row) => row[column] === value);
        return query;
      },
      is: (column: string, value: unknown) => {
        call.ops.push(`is ${column}`);
        filters.push((row) => (row[column] ?? null) === value);
        return query;
      },
      in: (column: string, values: Array<unknown>) => {
        call.ops.push(`in ${column}`);
        filters.push((row) => values.includes(row[column]));
        return query;
      },
      gte: () => query,
      order: () => query,
      maybeSingle: async () => ({ data: run().data?.[0] ?? null, error: null }),
      single: async () => ({ data: run().data?.[0] ?? null, error: null }),
      then: (
        resolve: (value: unknown) => unknown,
        reject?: (reason: unknown) => unknown,
      ) => Promise.resolve(run()).then(resolve, reject),
    };
    return query;

    /** Apply the recorded insert, update and filters. */
    function run() {
      const error = errors[table];
      if (error) {
        return { data: null, count: null, error };
      }
      const rows = (tables[table] ??= []);
      if (insert) {
        rows.push({ id: `${table}-${rows.length + 1}`, ...insert });
      }
      const hits = insert
        ? rows.slice(-1)
        : rows.filter((row) => filters.every((keep) => keep(row)));
      if (patch) {
        for (const row of hits) {
          Object.assign(row, patch);
        }
      }
      const data = hits.map((row) =>
        columns
          ? Object.fromEntries(columns.map((column) => [column, row[column]]))
          : { ...row },
      );
      return head
        ? { data: null, count: data.length, error: null }
        : { data, count: data.length, error: null };
    }
  }
}
