/** A group's work request and its database, for the group-check tests. */
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { CHAT, REQUEST_ID } from "../handler.test-fixture.ts";

export const GROUP = "120363000000000001@g.us";
export const GROUP_CHAT = { ...CHAT, chat_id: GROUP, is_group: true };

/** The request row, as loadRequest reads it. */
const ROW = {
  id: REQUEST_ID,
  tenant_id: "tenant",
  conversation_id: "conversation",
  route_id: "route",
  reply_whatsapp: GROUP_CHAT,
  kind: "chat",
  summary_job: null,
  group_request_id: "group-request",
  carmen_project_routes: {
    label: "Auto",
    emoji: "⚙️",
    voice: null,
    owner_user_id: "owner",
  },
};
/** The same request, as the check takes it. */
export const REQUEST = {
  ...ROW,
  reply_whatsapp: GROUP_CHAT,
  label: "Auto",
  emoji: null,
  voice: null,
  owner_user_id: "owner",
};

/**
 * A database where the group asked for a fix, recording filters and inserts. `broken` names a
 * table whose reads fail.
 */
export function fakeGroupDb(broken?: string) {
  const filters: Array<string> = [];
  const inserts: Array<{ table: string; row: Record<string, unknown> }> = [];
  /** One query chain on a table. */
  function from(table: string) {
    let columns = "";
    let inserted = false;
    /** The table's rows: one object for a single read, a list otherwise. */
    function result() {
      if (table === broken) {
        return { data: null, error: { message: "down" } };
      }
      const rows: Record<string, unknown> = {
        carmen_project_requests:
          columns === "reply_whatsapp" ? { reply_whatsapp: CHAT } : ROW,
        claude_group_requests: {
          tenant_id: "tenant",
          group_chat_id: GROUP,
          message: "Dana: תתקנו את האוטומציה",
        },
        whatsapp_groups: { id: "group-row" },
        clients: [{ name: "Beta Fitness" }],
        ai_conversations: { messages: [] },
      };
      return {
        data: inserted ? { id: "message" } : (rows[table] ?? []),
        error: null,
      };
    }
    const chain: Record<string, unknown> = {
      select: (value: string) => {
        columns = value ?? "";
        return chain;
      },
      insert: (row: Record<string, unknown>) => {
        inserted = true;
        inserts.push({ table, row });
        return chain;
      },
      eq: (name: string, value: unknown) => {
        filters.push(`${table}.${name}=${value}`);
        return chain;
      },
      maybeSingle: () => Promise.resolve(result()),
      single: () => Promise.resolve(result()),
      then: (resolve: (value: unknown) => unknown) => resolve(result()),
    };
    for (const name of [
      "update",
      "delete",
      "gte",
      "order",
      "limit",
      "range",
      "in",
    ]) {
      chain[name] = () => chain;
    }
    return chain;
  }
  return { sb: { from } as unknown as DbClient, filters, inserts };
}
