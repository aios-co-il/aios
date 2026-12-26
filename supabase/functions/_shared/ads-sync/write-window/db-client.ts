type DbError = { message?: string } | null;
type DbResult = PromiseLike<{ error: DbError; data?: unknown }>;
type FilterChain = DbResult & {
  eq(column: string, value: unknown): FilterChain;
  or(filter: string): DbResult & { limit(count: number): DbResult };
  maybeSingle(): DbResult;
};
type TableApi = {
  select(columns: string): FilterChain;
  update(values: Record<string, unknown>): FilterChain;
  delete(): FilterChain;
  insert(rows: Array<Record<string, unknown>>): DbResult;
};
export type SyncDbClient = { from(table: string): TableApi };

/**
 * A client as callers pass it: supabase-js or a test fake. The entry points
 * take this and narrow it with asSyncDbClient, because checking a whole
 * supabase-js client against SyncDbClient exceeds TypeScript's instantiation
 * depth (TS2589).
 */
export type SyncClient = { from(table: string): unknown };

/** The duck-typed view the helpers use; `from` returns the PostgREST builder. */
export function asSyncDbClient(client: SyncClient): SyncDbClient {
  return client as SyncDbClient;
}

export type DbClients = {
  deleteClient: SyncDbClient;
  insertClient?: SyncDbClient;
};
