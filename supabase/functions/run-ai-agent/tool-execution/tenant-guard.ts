import type { DbClient } from "../../_shared/supabase-clients.ts";
import { TENANT_TABLES } from "./tenant-tables.generated.ts";
import { assertRowsAllowed } from "./tenant-guard-writes.ts";
import type { ClientScope } from "./client-scope.ts";

/**
 * Carmen's tools read with the service role, which skips RLS, so a tool that
 * forgets its tenant filter reads every tenant (the DMM↔MarketingCaptain leak,
 * #1684). The guard wraps the client every tool gets: each read, update and
 * delete of a tenant table is narrowed to the caller's tenant, plus the
 * agencies and clients a partner tenant shares with it, and an insert of a row
 * for another tenant throws. With a client scope, rows of `clients` and of
 * every table keyed by client_id are narrowed to the scope's clients too, and
 * a write naming another client throws. A tool cannot widen this by mistake.
 */
export function tenantGuardedClient(
  db: DbClient,
  scope: TenantGuardScope,
): DbClient {
  return new Proxy(db, {
    get(target, prop, receiver) {
      if (prop === "from") {
        return (relation: string) =>
          guardTable(
            Reflect.apply(target.from, target, [relation]),
            relation,
            scope,
          );
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

/** What the caller's tenant may read: its own rows and what partners share. */
export type TenantGuardScope = {
  tenantId: string;
  /** Agencies other tenants share with this one (agency_tenant_access). */
  sharedAgencies: Array<{ sourceTenantId: string; agencyId: string }>;
  /** Clients of those agencies, for tables keyed by client_id only. */
  sharedClients: Array<{ sourceTenantId: string; clientId: string }>;
  /** The clients the caller may touch (client-scope.ts); absent or null = every client. */
  clients?: ClientScope | null;
};

/** The filter methods the guard adds; every PostgREST filter builder has them. */
type FilterBuilder = {
  eq(column: string, value: string): FilterBuilder;
  or(filters: string): FilterBuilder;
};

const WRITES_WITH_ROWS = new Set(["insert", "upsert"]);

/** Tables whose rows without a tenant are global defaults every tenant reads (never writes). */
const GLOBAL_ROW_TABLES = new Set(["ai_skills", "agent_tools"]);
const NARROWED = new Set(["select", "update", "delete"]);

/**
 * The PostgREST `or` filter for a table's rows the caller may touch, or null
 * when its own tenant is all: partner rows of shared agencies or clients, and
 * on a read (`global`) the tenantless rows of GLOBAL_ROW_TABLES.
 */
export function partnerFilter(
  table: string,
  scope: TenantGuardScope,
  global = false,
): string | null {
  const keys = TENANT_TABLES[table];
  const parts = [`tenant_id.eq.${scope.tenantId}`];
  if (keys?.agencyId) {
    for (const [source, ids] of groupBySource(
      scope.sharedAgencies,
      "agencyId",
    )) {
      parts.push(`and(tenant_id.eq.${source},agency_id.in.(${ids.join(",")}))`);
    }
  }
  if (keys?.clientId) {
    for (const [source, ids] of groupBySource(
      scope.sharedClients,
      "clientId",
    )) {
      parts.push(`and(tenant_id.eq.${source},client_id.in.(${ids.join(",")}))`);
    }
  }
  if (global && GLOBAL_ROW_TABLES.has(table)) {
    parts.push("tenant_id.is.null");
  }
  return parts.length > 1 ? parts.join(",") : null;
}

/** Wraps one table's query builder; tables without tenant_id pass through. */
function guardTable<Builder extends object>(
  builder: Builder,
  table: string,
  scope: TenantGuardScope,
): Builder {
  if (!TENANT_TABLES[table]) {
    return builder;
  }
  return new Proxy(builder, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== "function") {
        return value;
      }
      const name = String(prop);
      return (...args: Array<unknown>) => {
        if (WRITES_WITH_ROWS.has(name) || name === "update") {
          assertRowsAllowed(table, args[0], scope);
        }
        const result = Reflect.apply(value, target, args);
        return NARROWED.has(name)
          ? narrow(result, table, scope, name === "select")
          : result;
      };
    },
  });
}

/** Adds the caller's tenant filter, and its client filter, to a filter builder. */
function narrow(
  builder: unknown,
  table: string,
  scope: TenantGuardScope,
  read: boolean,
): unknown {
  const filters = builder as FilterBuilder;
  const partners = partnerFilter(table, scope, read);
  const clients = clientFilter(table, scope.clients);
  if (!clients) {
    return partners
      ? filters.or(partners)
      : filters.eq("tenant_id", scope.tenantId);
  }
  // One `or` parameter: both conditions must hold, and PostgREST would not
  // say how it combines two `or` parameters on one request.
  return partners
    ? filters.or(`and(or(${partners}),or(${clients}))`)
    : filters.eq("tenant_id", scope.tenantId).or(clients);
}

/** Stands in for an empty id list, which `in.()` does not express. */
export const NO_CLIENT = "00000000-0000-0000-0000-000000000000";

/**
 * The PostgREST `or` filter for a table's rows inside the client scope, or
 * null when the table is not client data or the caller is not narrowed.
 */
export function clientFilter(
  table: string,
  clients: ClientScope | null | undefined,
): string | null {
  if (!clients) {
    return null;
  }
  const own = clients.tableFilters?.[table];
  if (own) {
    return own;
  }
  const ids = (clients.clientIds.length ? clients.clientIds : [NO_CLIENT]).join(
    ",",
  );
  if (table === "clients") {
    return `id.in.(${ids})`;
  }
  if (!TENANT_TABLES[table]?.clientId) {
    return null;
  }
  return clients.includeUnassigned
    ? `client_id.in.(${ids}),client_id.is.null`
    : `client_id.in.(${ids})`;
}

/** Ids per source tenant. */
function groupBySource<Key extends "agencyId" | "clientId">(
  shares: Array<{ sourceTenantId: string } & Record<Key, string>>,
  key: Key,
): Map<string, Array<string>> {
  const bySource = new Map<string, Array<string>>();
  for (const share of shares) {
    bySource.set(share.sourceTenantId, [
      ...(bySource.get(share.sourceTenantId) ?? []),
      share[key],
    ]);
  }
  return bySource;
}
