/** Fakes shared by the carmen-project-reply tests: a request, the database, storage and a POST. */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CarmenWaNotify } from "../_shared/carmen-session-identity.ts";
import type { ProjectFileStore } from "../_shared/project-routes/files.ts";

export const REQUEST_ID = "11111111-2222-3333-4444-555555555555";
export const SECRET = "shared-secret";

/** A WhatsApp origin as the request row stores it. */
export const CHAT: CarmenWaNotify = {
  surface: "whatsapp",
  tenant_id: "tenant",
  automation_id: null,
  connection_user_id: "line-owner",
  chat_id: "972521234567@c.us",
  phone_number: "972521234567",
  is_group: false,
};

export type Call = { table: string; op: string; payload?: unknown };

/**
 * A database fake for the chains the handler runs: the request row (or none), message inserts
 * and the conversation's JSON copy. Records every write.
 */
export function fakeDb(request: Record<string, unknown> | null) {
  const calls: Array<Call> = [];
  let messages = 0;
  /** One query chain on a table; its result follows the last write it made. */
  function builder(table: string) {
    let op = "select";
    /** What the chain resolves to. */
    function result() {
      if (table === "processed_webhook_messages") {
        return { data: null, error: null };
      }
      if (op === "insert") {
        messages += 1;
        return { data: { id: `message-${messages}` }, error: null };
      }
      if (op === "update") {
        return { data: null, error: null };
      }
      if (table === "carmen_project_requests") {
        return { data: request, error: null };
      }
      return { data: { messages: [] }, error: null };
    }
    /** Records a write and keeps the chain going. */
    function write(kind: string, payload: unknown) {
      op = kind;
      calls.push({ table, op, payload });
      return chain;
    }
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      in: () => chain,
      insert: (row: unknown) => write("insert", row),
      update: (row: unknown) => write("update", row),
      delete: () => write("delete", null),
      maybeSingle: () => Promise.resolve(result()),
      single: () => Promise.resolve(result()),
      then: (resolve: (value: unknown) => unknown) => resolve(result()),
    };
    return chain;
  }
  const db = { from: builder } as unknown as DbClient;
  return { db, calls };
}

/** A request row with its route's label. */
export function requestRow(replyWhatsapp: CarmenWaNotify | null) {
  return {
    id: REQUEST_ID,
    tenant_id: "tenant",
    conversation_id: "conversation",
    route_id: "route-pa",
    reply_whatsapp: replyWhatsapp,
    carmen_project_routes: { label: "PA", emoji: "🧭" },
  };
}

/** A POST with the shared bearer. */
export function post(body: unknown, token = SECRET): Request {
  return new Request("https://x/functions/v1/carmen-project-reply", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

/** A storage fake that records uploads and signs each path as https://signed/<path>. */
export function fakeStore() {
  const uploads: Array<{ path: string; mime: string }> = [];
  const store: ProjectFileStore = {
    download: () => Promise.reject(new Error("not used")),
    upload: (path, _bytes, mime) => {
      uploads.push({ path, mime });
      return Promise.resolve();
    },
    sign: (path) => Promise.resolve(`https://signed/${path}`),
  };
  return { store, uploads };
}
