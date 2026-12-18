/**
 * A Manus line's database for the private echo tests: chat_messages and
 * whatsapp_outbound_intents behind the stateful REST fake and the real supabase-js client, so
 * every filter the guard sends is applied and an unsupported one throws.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { DbClient } from "../supabase-clients.ts";
import { fakeSupabaseHttp } from "../testing/fake-supabase-http.ts";

type Row = Record<string, unknown>;

export const SUPABASE_URL = "http://db.test";
export const TENANT = "11111111-1111-4111-8111-111111111111";
export const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
export const LINE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const OTHER_LINE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const SENDER = "33333333-3333-4333-8333-333333333333";
/** The line's own phone: its chat with itself. */
export const LINE_PHONE = "972501112222";

/** The line as manus-wa-webhook and send-manus-wa-message read it. */
export const MANUS_LINE = { id: LINE, tenant_id: TENANT, user_id: SENDER };

/** The database, its tables (changed by writes) and every request it received. */
export function echoWorld(tables: Record<string, Array<Row>> = {}) {
  const seeded = {
    chat_messages: [],
    whatsapp_outbound_intents: [],
    ...tables,
  };
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: seeded,
    stateful: true,
    defaults: {
      chat_messages: () => ({ created_at: new Date().toISOString() }),
      whatsapp_outbound_intents: () => ({
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      }),
    },
  });
  const db = createClient(SUPABASE_URL, "service-role-key", {
    global: { fetch: http.fetch },
    auth: { persistSession: false },
  }) as unknown as DbClient;
  return { db, tables: seeded as Record<string, Array<Row>>, http };
}

/**
 * The row send-manus-wa-message stores once the gateway accepted a private send (its
 * chat_messages insert): every sender names its user.
 */
export function senderRow(text: string, overrides: Row = {}): Row {
  return {
    tenant_id: TENANT,
    connection_user_id: SENDER,
    integration_id: LINE,
    message_text: text,
    direction: "outbound",
    channel: "whatsapp",
    provider: "manus_wa",
    sent_by_user_id: SENDER,
    raw_provider_data: { success: true, messageId: "sent-1" },
    sender_phone: LINE_PHONE,
    created_at: new Date().toISOString(),
    ...overrides,
  };
}
