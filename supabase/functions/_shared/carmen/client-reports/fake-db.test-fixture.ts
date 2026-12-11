// A tiny PostgREST stand-in for the client-reports tests: eq/in filters, no writes.

/** A fake db over these rows; filters by eq/in and reads "alias:column" selects like PostgREST. */
export function fakeDb(tables: Record<string, Array<Record<string, unknown>>>) {
  return {
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      let aliases: Array<[string, string]> = [];
      const query = {
        select: (columns: string) => {
          aliases = columns
            .split(",")
            .map((part) => part.trim().split(":"))
            .filter((pair) => pair.length === 2) as Array<[string, string]>;
          return query;
        },
        eq: (column: string, value: unknown) => {
          rows = rows.filter((row) => row[column] === value);
          return query;
        },
        in: (column: string, values: Array<unknown>) => {
          rows = rows.filter((row) => values.includes(row[column]));
          return query;
        },
        order: () => query,
        then: (resolve: (value: unknown) => unknown) =>
          resolve({
            data: rows.map((row) => ({
              ...row,
              ...Object.fromEntries(
                aliases.map(([alias, column]) => [alias, row[column]]),
              ),
            })),
            error: null,
          }),
      };
      return query;
    },
  } as never;
}
