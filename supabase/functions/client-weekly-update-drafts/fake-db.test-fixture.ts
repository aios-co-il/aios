// A small PostgREST stand-in for the weekly-draft tests: eq/gte/contains
// filters, newest-first order, limit, maybeSingle, and inserts it records.

type Row = Record<string, unknown>;

/** A fake db over `tables`; inserted rows land in `inserted` (and the table). */
export function fakeDb(tables: Record<string, Array<Row>>) {
  const inserted: Array<{ table: string; row: Row }> = [];
  const db = {
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      let pending: Row | null = null;
      const result = () =>
        pending ? { data: pending, error: null } : { data: rows, error: null };
      const query = {
        select: () => query,
        or: () => query,
        eq: (column: string, value: unknown) => {
          rows = rows.filter((row) => row[column] === value);
          return query;
        },
        gte: (column: string, value: string) => {
          rows = rows.filter((row) => String(row[column]) >= value);
          return query;
        },
        contains: (column: string, value: Row) => {
          rows = rows.filter((row) =>
            Object.entries(value).every(
              ([key, wanted]) =>
                (row[column] as Row | undefined)?.[key] === wanted,
            ),
          );
          return query;
        },
        order: (column: string, opts?: { ascending?: boolean }) => {
          rows.sort((a, b) =>
            String(a[column]).localeCompare(String(b[column])),
          );
          if (opts?.ascending === false) {
            rows.reverse();
          }
          return query;
        },
        limit: (count: number) => {
          rows = rows.slice(0, count);
          return query;
        },
        maybeSingle: () =>
          Promise.resolve({ data: rows[0] ?? null, error: null }),
        single: () =>
          Promise.resolve({ data: pending ?? rows[0], error: null }),
        insert: (row: Row) => {
          pending = { id: `approval-${inserted.length + 1}`, ...row };
          inserted.push({ table, row: pending });
          (tables[table] ??= []).push(pending);
          return query;
        },
        then: (resolve: (value: unknown) => unknown) => resolve(result()),
      };
      return query;
    },
  };
  return { db: db as never, inserted };
}
