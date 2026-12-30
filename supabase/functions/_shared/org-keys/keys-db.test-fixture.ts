import type { DbClient } from "../supabase-clients.ts";
import type { KeySource } from "./key-source.ts";

type Org = { source?: KeySource; settings?: Record<string, unknown> };

/**
 * A database holding each org's key choice and `llm` settings, answering only for the tenant it is
 * asked about. `failing` names a table whose reads fail; `reads` lists "table tenant" in order.
 */
export function keysDb(orgs: Record<string, Org>, failing?: string) {
  const reads: Array<string> = [];
  function from(table: string) {
    const where: Record<string, unknown> = {};
    function row() {
      const org = orgs[String(where.tenant_id)];
      if (table === "org_ai_keys") {
        return org?.source ? { key_source: org.source } : null;
      }
      return table === "tenant_integrations" && org?.settings
        ? { settings: org.settings }
        : null;
    }
    const failed = table === failing ? { message: "boom" } : null;
    const query: Record<string, unknown> = {
      eq: (column: string, value: unknown) => {
        where[column] = value;
        return query;
      },
      maybeSingle: () => {
        reads.push(`${table} ${where.tenant_id}`);
        return Promise.resolve({ data: failed ? null : row(), error: failed });
      },
      then: (done: (rows: unknown) => unknown) =>
        Promise.resolve({ data: [], error: null }).then(done),
    };
    query.select = query.order = query.limit = () => query;
    return query;
  }
  return { db: { from } as unknown as DbClient, reads };
}
