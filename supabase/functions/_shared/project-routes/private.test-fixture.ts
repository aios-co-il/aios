/** Shared fakes for the private-chat routing tests. */
import type { PrivateMessage } from "./private.ts";
import type { InboundMessage } from "./inbound.ts";
import type { DbClient } from "../supabase-clients.ts";

export const CTO = {
  id: "route-cto",
  tenant_id: "tenant",
  owner_user_id: "david",
  trigger_word: "CTO",
  aliases: [],
  label: "CTO",
  description: null,
  cloud_session_id: "session_abc",
  allowed_phones: ["0521234567"],
  emoji: "🛠️",
  is_default: false,
  engine: "claude",
  grok_webhook_url: null,
  grok_webhook_auth: null,
  grok_webhook_signature_header: null,
};

/** A message from David's phone. */
export function message(
  text: string,
  senderPhone = "972521234567",
): PrivateMessage {
  return {
    tenantId: "tenant",
    integrationId: "line",
    connectionUserId: "line-owner",
    senderPhone,
    messageText: text,
    linePhone: "972501112222",
    outgoing: false,
    carmenLine: true,
  };
}

/** A message on the line that records its reactions. */
export function inbound(quotedBody: string | null = null) {
  const reactions: Array<string> = [];
  const handle: InboundMessage = {
    quotedBody,
    react: (emoji) => {
      reactions.push(emoji);
      return Promise.resolve(true);
    },
  };
  return { handle, reactions };
}

/**
 * A database fake: the routes, an empty conversation list, writes that succeed, and the chats'
 * projects (carmen_project_focus) kept in [focus] by chat key. With [workerSends] the
 * claude-session worker reports each queued prompt as sent; without it, the hand-off is refused.
 */
export function fakeDb(routes: Array<unknown>, { workerSends = false } = {}) {
  const writes: Array<string> = [];
  const focus = new Map<string, { route_id: string; updated_at: string }>();
  const rows: Array<{ table: string; row: unknown }> = [];
  /** One query chain on a table. */
  function builder(table: string) {
    let writing = false;
    let chatKey = "";
    /** What the chain resolves to. */
    function result() {
      if (table === "carmen_project_focus") {
        return {
          data: writing ? null : (focus.get(chatKey) ?? null),
          error: null,
        };
      }
      if (writing) {
        return { data: { id: `${table}-1`, messages: [] }, error: null };
      }
      if (table === "carmen_project_routes") {
        return { data: routes, error: null };
      }
      if (table === "claude_session_messages" && workerSends) {
        return { data: { status: "sent" }, error: null };
      }
      return { data: null, error: null };
    }
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: (column: string, value: string) => {
        if (column === "chat_key") {
          chatKey = value;
        }
        return chain;
      },
      in: () => chain,
      lt: () => chain,
      or: () => chain,
      upsert: (row: {
        chat_key: string;
        route_id: string;
        updated_at: string;
      }) => {
        writing = true;
        focus.set(row.chat_key, {
          route_id: row.route_id,
          updated_at: row.updated_at,
        });
        return chain;
      },
      delete: () => {
        writing = true;
        return {
          eq: () => ({
            eq: (_column: string, key: string) => {
              focus.delete(key);
              return Promise.resolve({ error: null });
            },
          }),
        };
      },
      order: () => chain,
      limit: () => chain,
      insert: (row: unknown) => {
        writing = true;
        writes.push(table);
        rows.push({ table, row });
        return chain;
      },
      update: (row: unknown) => {
        writing = true;
        rows.push({ table, row });
        return chain;
      },
      maybeSingle: () => Promise.resolve(result()),
      single: () => Promise.resolve(result()),
      then: (resolve: (value: unknown) => unknown) => resolve(result()),
    };
    return chain;
  }
  const uploads: Array<string> = [];
  const storage = {
    from: () => ({
      upload: (path: string) => {
        uploads.push(path);
        return Promise.resolve({ error: null });
      },
      createSignedUrl: (path: string) =>
        Promise.resolve({
          data: { signedUrl: `https://signed/${path}` },
          error: null,
        }),
    }),
  };
  /** No worker is at work, and nothing is parked. */
  function rpc() {
    return Promise.resolve({ data: null, error: null });
  }
  return {
    db: { from: builder, storage, rpc } as unknown as DbClient,
    writes,
    rows,
    uploads,
    focus,
  };
}
