import type { TeamMemoryRpcClient } from "./team-memory-store.ts";

/** A small stand-in for the database cap (carmen_shared_memory_max_items). */
export const FAKE_MAX_ITEMS = 5;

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

const SHORT_TTL_MS = 36 * 60 * 60 * 1000;
const MEDIUM_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** In-memory fake of the team_memory_read, team_memory_write and team_memory_finish SQL RPCs. */
export function createFakeMemoryDb(
  initialRows: Array<StoredMemoryRow> = [],
  now: Date = new Date("2026-12-15T12:00:00.000Z"),
): { db: TeamMemoryRpcClient; rows: Array<StoredMemoryRow> } {
  const rows: Array<StoredMemoryRow> = [...initialRows];

  const db: TeamMemoryRpcClient = {
    async rpc(fn: string, args: Record<string, unknown>) {
      const nowIso = now.toISOString();

      if (fn === "team_memory_read") {
        const tenantId = String(args.p_tenant_id ?? "");
        const userId = String(args.p_user_id ?? "");
        const scope = args.p_scope ? String(args.p_scope) : null;
        const key = args.p_key ? String(args.p_key) : null;

        const data = rows
          .filter(
            (r) =>
              r.tenant_id === tenantId &&
              r.user_id === userId &&
              (r.expires_at === null || r.expires_at > nowIso) &&
              (scope === null || r.scope === scope) &&
              (key === null || r.key === key),
          )
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
          .map((r) => ({
            scope: r.scope,
            key: r.key,
            content: r.content,
            source: r.source_label,
            updated_at: r.updated_at,
            expires_at: r.expires_at,
          }));
        return { data, error: null };
      }

      if (fn === "team_memory_write") {
        const tenantId = String(args.p_tenant_id ?? "");
        const userId = String(args.p_user_id ?? "");
        const scope = String(args.p_scope ?? "");
        const key = String(args.p_key ?? "");
        const content = String(args.p_content ?? "").trim();
        const source = String(args.p_source_label ?? "");

        for (let i = rows.length - 1; i >= 0; i--) {
          const r = rows[i];
          if (
            r.tenant_id === tenantId &&
            r.user_id === userId &&
            r.expires_at !== null &&
            r.expires_at <= nowIso
          ) {
            rows.splice(i, 1);
          }
        }

        const otherLive = rows.filter(
          (r) =>
            r.tenant_id === tenantId &&
            r.user_id === userId &&
            r.key !== key &&
            (r.expires_at === null || r.expires_at > nowIso),
        ).length;
        if (otherLive >= FAKE_MAX_ITEMS) {
          return {
            data: null,
            error: {
              message: `team_memory_write: owner already has ${FAKE_MAX_ITEMS} items; finish or forget some first`,
            },
          };
        }

        const expiresAt =
          scope === "short"
            ? new Date(now.getTime() + SHORT_TTL_MS).toISOString()
            : scope === "medium"
              ? new Date(now.getTime() + MEDIUM_TTL_MS).toISOString()
              : null;

        const idx = rows.findIndex(
          (r) =>
            r.tenant_id === tenantId && r.user_id === userId && r.key === key,
        );
        const next: StoredMemoryRow = {
          id: idx >= 0 ? rows[idx].id : crypto.randomUUID(),
          tenant_id: tenantId,
          user_id: userId,
          scope,
          key,
          content,
          source_label: source,
          source_route_id: null,
          expires_at: expiresAt,
          updated_at: nowIso,
        };
        if (idx >= 0) {
          rows[idx] = next;
        } else {
          rows.push(next);
        }
        return {
          data: { saved: true, scope, key, source, expires_at: expiresAt },
          error: null,
        };
      }

      if (fn === "team_memory_finish") {
        const subject = String(args.p_key ?? "").replace(/^(open|done)\./, "");
        const open = rows.findIndex(
          (r) =>
            r.tenant_id === args.p_tenant_id &&
            r.user_id === args.p_user_id &&
            r.key === `open.${subject}`,
        );
        if (open >= 0) {
          rows.splice(open, 1);
        }
        rows.push({
          id: crypto.randomUUID(),
          tenant_id: String(args.p_tenant_id),
          user_id: String(args.p_user_id),
          scope: "short",
          key: `done.${subject}`,
          content: String(args.p_outcome),
          source_label: String(args.p_source_label),
          source_route_id: null,
          expires_at: new Date(now.getTime() + SHORT_TTL_MS).toISOString(),
          updated_at: nowIso,
        });
        return {
          data: { key: `done.${subject}`, closed_open_item: open >= 0 },
          error: null,
        };
      }

      return { data: null, error: { message: `Unknown RPC: ${fn}` } };
    },
  };

  return { db, rows };
}
