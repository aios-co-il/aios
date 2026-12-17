import { z } from "npm:zod@3.25.76";

/** Keep the legacy empty-list and per-row fallback at the stored session boundary. */
export function readSessionRows(value: unknown) {
  return sessionRows.parse(value);
}

const sessionRows = z
  .array(z.object({ external_session_id: z.unknown().optional() }).catch({}))
  .catch([]);

export interface OpenChatSessionsQuery extends PromiseLike<{ data: unknown }> {
  eq(column: string, value: string): OpenChatSessionsQuery;
  not(column: string, operator: string, value: null): OpenChatSessionsQuery;
  order(column: string, options: { ascending: boolean }): OpenChatSessionsQuery;
  limit(count: number): OpenChatSessionsQuery;
}

export interface OpenChatClient {
  from(table: string): {
    select(columns: string): OpenChatSessionsQuery;
  };
}
