/** An org's own Claude route in tests: a private message on its line and a fake database. */
import type { DbClient } from "../supabase-clients.ts";
import type { TenantClaudeMessage } from "./whatsapp-route.ts";

const MINUTE_MS = 60_000;

/** The time that many minutes ago. */
export function ago(minutes: number): string {
  return new Date(Date.now() - minutes * MINUTE_MS).toISOString();
}

/** A private message from Felix's phone on his org's line. */
export function message(messageText: string): TenantClaudeMessage {
  return {
    tenantId: "org",
    integrationId: "line",
    senderPhone: "972501234567",
    messageText,
    outgoing: false,
  };
}

export type LastRequest = {
  route_id: string;
  created_at: string;
  replied_at: string | null;
  follow_up_ended_at: string | null;
};

/** A database fake: the org's one route, the chat's last request and stored messages. */
export function fakeDb(
  options: {
    wakeWord?: string;
    /** The line the org's routine is connected to; any line when left out. */
    line?: string;
    /** Whose routines the org has, one each; Dani's when left out. */
    owners?: Array<string>;
    last?: LastRequest;
    chat?: Array<Record<string, unknown>>;
    chatError?: string;
    lastError?: string;
    fireError?: string;
    /** What the database returns as the owner's thread, for their own message. */
    thread?: Array<Record<string, unknown>>;
  } = {},
) {
  const fired: Array<string> = [];
  const filters: Array<string> = [];
  const updates: Array<unknown> = [];
  const uploads: Array<string> = [];
  const threadReads: Array<unknown> = [];
  /** The storage a sent picture is kept in. */
  const storage = {
    from: () => ({
      upload: (path: string) => {
        uploads.push(path);
        return Promise.resolve({ error: null });
      },
    }),
  };
  /** One query chain on a table; every filter is recorded. */
  function from(table: string) {
    /** What the chain resolves to. */
    function result() {
      if (table === "tenant_claude_settings") {
        return { data: { claude_byo_enabled: true }, error: null };
      }
      if (table === "tenant_claude_routes") {
        const wake_word = options.wakeWord ?? "קלוד";
        const allowed_phones = ["972501234567"];
        const integration_id = options.line ?? null;
        const data = (options.owners ?? ["dani"]).map((user_id, i) => {
          const link = { integration_id, user_id };
          return { id: `r${i + 1}`, wake_word, allowed_phones, link };
        });
        return { data, error: null };
      }
      if (table === "chat_messages") {
        return options.chatError
          ? { data: null, error: { message: options.chatError } }
          : { data: options.chat ?? [], error: null };
      }
      return options.lastError
        ? { data: null, error: { message: options.lastError } }
        : { data: options.last ?? null, error: null };
    }
    const chain: Record<string, unknown> = {
      maybeSingle: () => Promise.resolve(result()),
      then: (resolve: (value: unknown) => unknown) => resolve(result()),
      update: (row: unknown) => {
        updates.push(row);
        return chain;
      },
    };
    for (const step of ["select", "in", "gte", "order", "limit"]) {
      chain[step] = () => chain;
    }
    for (const step of ["eq", "is"]) {
      chain[step] = (column: string, value: unknown) => {
        filters.push(`${table}.${column}=${value}`);
        return chain;
      };
    }
    return chain;
  }
  /** The fire RPC, and the read of the owner's thread. */
  function rpc(name: string, args: { p_message: string }) {
    if (name === "own_claude_thread_for_message") {
      threadReads.push(args);
      return Promise.resolve({ data: options.thread ?? [], error: null });
    }
    fired.push(args.p_message);
    return Promise.resolve(
      options.fireError
        ? { data: null, error: { message: options.fireError } }
        : { data: "request-1", error: null },
    );
  }
  return {
    db: { from, rpc, storage } as unknown as DbClient,
    fired,
    filters,
    updates,
    uploads,
    threadReads,
  };
}
