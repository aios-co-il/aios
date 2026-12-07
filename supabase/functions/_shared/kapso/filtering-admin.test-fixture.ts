// A read-only Supabase client for tests over in-memory tables. It applies
// eq, in and settings->> filters, so a query that drops a filter reads rows
// it should not and the test fails.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

export type FakeRow = Record<string, unknown>;

/** A client whose `from(table)` reads `tables[table]` through the query's filters. */
export function filteringAdmin(
  tables: Record<string, Array<FakeRow>>,
): SupabaseClient {
  const query = (rows: Array<FakeRow>) => {
    const narrow = (keep: (row: FakeRow) => boolean) =>
      query(rows.filter(keep));
    return {
      select: () => query(rows),
      eq: (column: string, value: unknown) =>
        narrow((row) => row[column] === value),
      in: (column: string, values: Array<unknown>) =>
        narrow((row) => values.includes(row[column])),
      filter: (path: string, _op: "eq", value: unknown) => {
        const key = path.replace("settings->>", "");
        return narrow(
          (row) => (row.settings as FakeRow | null)?.[key] === value,
        );
      },
      maybeSingle: () =>
        Promise.resolve({ data: rows[0] ?? null, error: null }),
      then: (
        resolve: (result: { data: Array<FakeRow>; error: null }) => void,
      ) => resolve({ data: rows, error: null }),
    };
  };
  // The fake covers only the reads these tests make, not the whole client.
  return {
    from: (table: string) => query(tables[table] ?? []),
  } as unknown as SupabaseClient;
}
