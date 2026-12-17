import type { OpenChatSessionsQuery } from "./sticky-agent/session-rows.ts";

type LookupResult = { data: unknown };

interface LookupQuery extends OpenChatSessionsQuery {
  select(): LookupQuery;
  eq(): LookupQuery;
  not(): LookupQuery;
  order(): LookupQuery;
  limit(): LookupQuery;
  maybeSingle(): Promise<LookupResult>;
}

/** Model only the query operations used by the open-chat and sticky lookups. */
export function openChatClient(
  calls: Array<string>,
  data: (table: string) => { row: unknown; rows: unknown },
  error?: { message: string },
) {
  return {
    from(table: string) {
      calls.push(table);
      const result = data(table);
      const pending = Promise.resolve({ data: result.rows, error });
      const chain: LookupQuery = {
        select: () => chain,
        eq: () => chain,
        not: () => chain,
        order: () => chain,
        limit: () => chain,
        maybeSingle: () => Promise.resolve({ data: result.row }),
        then: pending.then.bind(pending),
      };

      return chain;
    },
  };
}
