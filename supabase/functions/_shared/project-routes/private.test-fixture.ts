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

/** A database fake: the routes, an empty conversation list, and writes that succeed. */
export function fakeDb(routes: Array<unknown>) {
  const writes: Array<string> = [];
  const rows: Array<{ table: string; row: unknown }> = [];
  /** One query chain on a table. */
  function builder(table: string) {
    let writing = false;
    /** What the chain resolves to. */
    function result() {
      if (writing) {
        return { data: { id: `${table}-1`, messages: [] }, error: null };
      }
      if (table === "carmen_project_routes") {
        return { data: routes, error: null };
      }
      return { data: null, error: null };
    }
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      order: () => chain,
      limit: () => chain,
      insert: (row: unknown) => {
        writing = true;
        writes.push(table);
        rows.push({ table, row });
        return chain;
      },
      update: () => {
        writing = true;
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
  return {
    db: { from: builder, storage } as unknown as DbClient,
    writes,
    rows,
    uploads,
  };
}
