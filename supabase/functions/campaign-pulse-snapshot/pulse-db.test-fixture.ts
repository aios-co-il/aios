/** A tiny supabase-js stand-in for the snapshot's helpers: fixed rows, eq/in/is filters, a query log. */
type Row = Record<string, unknown>;

/** Answers for rpc calls and tables whose reads fail. */
export type FakeDbOptions = {
  rpc?: (fn: string, args: Row) => { data?: unknown; error?: unknown };
  failing?: Record<string, string>;
};

/** A query builder over `tables` that records each query it runs. */
export function fakeDb(
  tables: Record<string, Array<Row>>,
  opts: FakeDbOptions = {},
) {
  const log: Array<string> = [];

  /** One table's chainable query. */
  function from(table: string) {
    const filters: Array<(r: Row) => boolean> = [];
    const parts: Array<string> = [table];
    /** Records a step that does not filter. */
    function step(name: string, args: Array<unknown>) {
      parts.push(`${name}(${args.map((a) => JSON.stringify(a)).join(",")})`);
      return q;
    }
    /** The query's answer, logged once. */
    function result() {
      log.push(parts.join("."));
      if (opts.failing?.[table]) {
        return { data: null, error: { message: opts.failing[table] } };
      }
      const rows = (tables[table] || []).filter((r) =>
        filters.every((f) => f(r)),
      );
      return { data: rows, error: null };
    }
    const q = {
      select: (cols: string) => step("select", [cols]),
      eq: (c: string, v: unknown) => (
        filters.push((r) => r[c] === v),
        step("eq", [c, v])
      ),
      in: (c: string, v: Array<unknown>) => (
        filters.push((r) => v.includes(r[c])),
        step("in", [c, v])
      ),
      is: (c: string, v: unknown) => (
        filters.push((r) => (r[c] ?? null) === v),
        step("is", [c, v])
      ),
      order: (...a: Array<unknown>) => step("order", a),
      limit: (n: number) => step("limit", [n]),
      maybeSingle: () => {
        const r = result();
        return Promise.resolve({ ...r, data: r.data?.[0] ?? null });
      },
      then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
        Promise.resolve(result()).then(res, rej),
    };
    return q;
  }

  return {
    log,
    from,
    rpc: (fn: string, args: Row) => {
      log.push(`rpc:${fn}:${JSON.stringify(args)}`);
      return Promise.resolve(
        opts.rpc ? opts.rpc(fn, args) : { data: null, error: null },
      );
    },
  };
}
