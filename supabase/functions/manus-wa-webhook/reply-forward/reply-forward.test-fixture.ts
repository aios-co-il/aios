import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../../_shared/database.types.ts";
import { fakeSupabaseHttp } from "../../_shared/testing/fake-supabase-http.ts";
import type { PrivateReply } from "./forward.ts";

type Row = Record<string, unknown>;

export const URL_BASE = "https://db.test";
export const ORG = "11111111-1111-4111-8111-111111111111";
export const OTHER_ORG = "22222222-2222-4222-8222-222222222222";
export const DANI = "33333333-3333-4333-8333-333333333333";
export const LINE = "44444444-4444-4444-8444-444444444444";
export const OTHER_LINE = "55555555-5555-4555-8555-555555555555";
export const DANI_PHONE = "972500000001";
export const REPLIER = "972500000009";

/** A time this many minutes ago. */
export function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

/** A message Dani's own Claude sent to the replier an hour ago. */
export function sentForDani(over: Row = {}): Row {
  return {
    tenant_id: ORG,
    requested_by: DANI,
    tool_name: "send_whatsapp_via_gateway",
    tool_input: {
      phone: "050-000-0009",
      message: "שלום, מתי נוח לדבר?",
      integrationId: LINE,
    },
    execution_result: { success: true },
    status: "executed",
    created_at: minutesAgo(61),
    executed_at: minutesAgo(60),
    ...over,
  };
}

/** A message that left this line to the replier, as the chat stores it. */
export function outbound(text: string, minutes: number): Row {
  return {
    tenant_id: ORG,
    integration_id: LINE,
    direction: "outbound",
    group_id: null,
    sender_phone: REPLIER,
    message_text: text,
    created_at: minutesAgo(minutes),
  };
}

/** One org with Dani in it, and the message sent for Dani. */
export function replyTables(over: Record<string, Array<Row>> = {}) {
  return {
    tenant_users: [{ tenant_id: ORG, user_id: DANI }],
    tenant_member_phones: [
      { tenant_id: ORG, user_id: DANI, phone: DANI_PHONE },
    ],
    agent_approval_queue: [sentForDani()],
    ...over,
  } as Record<string, Array<Row>>;
}

/** The replier's answer on the org's line. */
export function replyOf(over: Partial<PrivateReply> = {}): PrivateReply {
  return {
    tenantId: ORG,
    integrationId: LINE,
    phone: REPLIER,
    quotedBody: null,
    payload: {},
    messageText: "מחר בעשר",
    senderName: "נועה",
    clientId: null,
    leadId: null,
    ...over,
  };
}

/** A client over these tables, and the WhatsApp sends made through it. */
export function replyDb(
  tables: Record<string, Array<Row>>,
  failing: Record<string, string> = {},
  sendStatus = 200,
) {
  const http = fakeSupabaseHttp({ supabaseUrl: URL_BASE, tables, failing });
  const db = createClient<Database>(URL_BASE, "service", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: http.fetch },
  });
  const sends: Array<Row> = [];
  /** The sender function, answering `sendStatus`. */
  function send(_input: URL | RequestInfo, init?: RequestInit) {
    sends.push(JSON.parse(String(init?.body)));
    return Promise.resolve(
      Response.json({ success: sendStatus < 300 }, { status: sendStatus }),
    );
  }
  return { db, sends, send };
}
