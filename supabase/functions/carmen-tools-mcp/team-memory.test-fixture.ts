import type { DbClient } from "../_shared/supabase-clients.ts";

export type StoredMemoryRow = {
  id: string;
  tenant_id: string;
  user_id: string;
  scope: string;
  key: string;
  content: string;
  source_label: string;
  source_route_id: string | null;
  expires_at: string | null;
  updated_at: string;
};

/** In-memory carmen_shared_memory table fake for testing tenant scoping, limits, and source tags. */
export function createFakeMemoryDb(initialRows: Array<StoredMemoryRow> = []): {
  db: DbClient;
  rows: Array<StoredMemoryRow>;
} {
  const rows: Array<StoredMemoryRow> = [...initialRows];

  const db = {
    from(table: string) {
      if (table !== "carmen_shared_memory") {
        throw new Error(`Unexpected table: ${table}`);
      }

      return {
        select(_columns: string, options?: { count?: string; head?: boolean }) {
          const filters: Array<(row: StoredMemoryRow) => boolean> = [];
          let limitCount = Infinity;

          const builder = {
            eq(col: keyof StoredMemoryRow, val: unknown) {
              filters.push((row) => row[col] === val);
              return builder;
            },
            neq(col: keyof StoredMemoryRow, val: unknown) {
              filters.push((row) => row[col] !== val);
              return builder;
            },
            or(expr: string) {
              const gtMatch = expr.match(/expires_at\.gt\.(.+)$/);
              if (gtMatch) {
                const cutoff = gtMatch[1];
                filters.push(
                  (row) => row.expires_at === null || row.expires_at > cutoff,
                );
              }
              return builder;
            },
            order() {
              return builder;
            },
            limit(n: number) {
              limitCount = n;
              return builder;
            },
            then(
              resolve: (val: {
                data: Array<StoredMemoryRow> | null;
                count?: number;
                error: null;
              }) => unknown,
            ) {
              const matched = rows
                .filter((row) => filters.every((fn) => fn(row)))
                .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
              if (options?.head) {
                return Promise.resolve(
                  resolve({ data: null, count: matched.length, error: null }),
                );
              }
              return Promise.resolve(
                resolve({
                  data: matched.slice(0, limitCount),
                  count: matched.length,
                  error: null,
                }),
              );
            },
          };

          return builder;
        },

        delete() {
          const filters: Array<(row: StoredMemoryRow) => boolean> = [];

          const builder = {
            eq(col: keyof StoredMemoryRow, val: unknown) {
              filters.push((row) => row[col] === val);
              return builder;
            },
            lte(col: keyof StoredMemoryRow, val: string) {
              filters.push((row) => {
                const cell = row[col];
                return typeof cell === "string" && cell <= val;
              });
              return builder;
            },
            then(resolve: (val: { error: null }) => unknown) {
              for (let i = rows.length - 1; i >= 0; i--) {
                if (filters.every((fn) => fn(rows[i]))) {
                  rows.splice(i, 1);
                }
              }
              return Promise.resolve(resolve({ error: null }));
            },
          };

          return builder;
        },

        upsert(payload: Omit<StoredMemoryRow, "id" | "updated_at">) {
          const existingIdx = rows.findIndex(
            (r) =>
              r.tenant_id === payload.tenant_id &&
              r.user_id === payload.user_id &&
              r.key === payload.key,
          );
          const next: StoredMemoryRow = {
            ...payload,
            id: existingIdx >= 0 ? rows[existingIdx].id : crypto.randomUUID(),
            updated_at: new Date().toISOString(),
          };
          if (existingIdx >= 0) {
            rows[existingIdx] = next;
          } else {
            rows.push(next);
          }
          return Promise.resolve({ error: null });
        },
      };
    },
  };

  return { db: db as unknown as DbClient, rows };
}
