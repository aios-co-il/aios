/** A query builder over in-memory rows: the calls ad-account-watch makes, writes included. */

export type Row = Record<string, unknown>;

/** The query-builder calls the function makes, over live rows. */
export function query(rows: Array<Row>) {
  const filters: Array<(row: Row) => boolean> = [];
  let write: ((matched: Array<Row>) => void) | null = null;
  function add(filter: (row: Row) => boolean) {
    filters.push(filter);
    return chain;
  }
  function execute() {
    const matched = rows.filter((row) => filters.every((f) => f(row)));
    write?.(matched);
    return matched.map((row) => ({ ...row }));
  }
  const chain = {
    select: () => chain,
    order: () => chain,
    limit: () => chain,
    eq: (column: string, value: unknown) => add((r) => r[column] === value),
    is: (column: string, value: unknown) =>
      add((r) => (r[column] ?? null) === value),
    in: (column: string, values: Array<unknown>) =>
      add((r) => values.includes(r[column])),
    update(values: Row) {
      write = (matched) => matched.forEach((row) => Object.assign(row, values));
      return chain;
    },
    upsert(values: Array<Row>) {
      for (const value of values) {
        const existing = rows.find(
          (row) =>
            row.tenant_id === value.tenant_id &&
            row.ad_account_id === value.ad_account_id,
        );
        if (existing) {
          Object.assign(existing, value);
        } else {
          rows.push({ ...value });
        }
      }
      return Promise.resolve({ data: null, error: null });
    },
    maybeSingle: () =>
      Promise.resolve({ data: execute()[0] ?? null, error: null }),
    then: <T>(ok: (result: { data: Array<Row>; error: null }) => T) =>
      Promise.resolve({ data: execute(), error: null }).then(ok),
  };
  return chain;
}
