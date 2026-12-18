import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { GROUP_ECHO_WINDOW_MS, isOwnGroupEcho } from "./group-echo.ts";

type Row = Record<string, unknown>;

const SUPABASE_URL = "http://echo-db.test";
const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const GROUP_CHAT = "120363000000000001@g.us";
const GROUP_ROW = "33333333-3333-4333-8333-333333333333";
const OTHER_GROUP_ROW = "44444444-4444-4444-8444-444444444444";
const NOW = new Date("2026-12-11T09:00:00.000Z");
const RECENT = new Date(NOW.getTime() - 30_000).toISOString();

const GROUPS: Array<Row> = [
  { id: GROUP_ROW, tenant_id: TENANT, group_chat_id: GROUP_CHAT },
];

/**
 * An outbound chat_messages row with these overrides. The fake serves rows as stored, so
 * `typed` (the guard's alias for raw_provider_data->>typeWebhook) is a column here.
 */
function outbound(extra: Row): Row {
  return {
    id: crypto.randomUUID(),
    tenant_id: TENANT,
    group_id: GROUP_ROW,
    direction: "outbound",
    provider: "manus_wa",
    message_text: "שלום לכולם",
    created_at: RECENT,
    typed: null,
    ...extra,
  };
}

/**
 * A real client over the shared in-memory PostgREST, and every query it sent. That fake
 * matches `eq.null` against null cells, which real PostgREST refuses on a uuid column
 * (the 400 of aios#1695), so the tests also check that no query sends it.
 */
function fakeDb(tables: Record<string, Array<Row>>) {
  const { fetch, calls } = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables,
  });
  const db = createClient<Database>(SUPABASE_URL, "service-role-key", {
    global: { fetch },
    auth: { persistSession: false },
  });

  /** Whether any query sent the `eq.null` filter real PostgREST refuses. */
  function sentEqNull(): boolean {
    return calls.some((call) =>
      [...call.url.searchParams.values()].includes("eq.null"),
    );
  }

  return { db, calls, sentEqNull };
}

const CHECK = {
  tenantIds: [TENANT],
  groupChatId: GROUP_CHAT,
  messageText: "שלום לכולם",
  now: NOW,
};

Deno.test({
  name: "isOwnGroupEcho",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async (t) => {
    await t.step(
      "matches our outbound to the same group in the window",
      async () => {
        const { db, sentEqNull } = fakeDb({
          whatsapp_groups: GROUPS,
          chat_messages: [outbound({})],
        });

        assertEquals(await isOwnGroupEcho(db, CHECK), true);
        assertEquals(sentEqNull(), false);
      },
    );

    await t.step(
      "keeps a message when the outbound went elsewhere",
      async () => {
        const { db } = fakeDb({
          whatsapp_groups: GROUPS,
          chat_messages: [
            outbound({ group_id: null }),
            outbound({ group_id: OTHER_GROUP_ROW }),
            outbound({ tenant_id: OTHER_TENANT }),
          ],
        });

        assertEquals(await isOwnGroupEcho(db, CHECK), false);
      },
    );

    await t.step(
      "keeps a message older, inbound or with other text",
      async () => {
        const old = new Date(NOW.getTime() - GROUP_ECHO_WINDOW_MS - 1000);
        const { db } = fakeDb({
          whatsapp_groups: GROUPS,
          chat_messages: [
            outbound({ created_at: old.toISOString() }),
            outbound({ direction: "inbound" }),
            outbound({ message_text: "משהו אחר" }),
          ],
        });

        assertEquals(await isOwnGroupEcho(db, CHECK), false);
      },
    );

    await t.step("finds the group under the routed tenant too", async () => {
      const { db } = fakeDb({
        whatsapp_groups: [{ ...GROUPS[0], tenant_id: OTHER_TENANT }],
        chat_messages: [outbound({ tenant_id: OTHER_TENANT })],
      });

      const check = { ...CHECK, tenantIds: [TENANT, OTHER_TENANT] };
      assertEquals(await isOwnGroupEcho(db, check), true);
    });

    await t.step(
      "keeps a message a person typed on the Green API phone",
      async () => {
        const typed = {
          provider: "green_api",
          typed: "outgoingMessageReceived",
        };
        const { db } = fakeDb({
          whatsapp_groups: GROUPS,
          chat_messages: [outbound(typed)],
        });

        assertEquals(await isOwnGroupEcho(db, CHECK), false);
      },
    );

    await t.step("drops the echo of our own Green API send", async () => {
      const sent = {
        provider: "green_api",
        typed: "outgoingAPIMessageReceived",
      };
      const { db } = fakeDb({
        whatsapp_groups: GROUPS,
        chat_messages: [outbound(sent)],
      });

      assertEquals(await isOwnGroupEcho(db, CHECK), true);
    });

    await t.step("keeps the message when the group is unknown", async () => {
      const { db, calls } = fakeDb({
        whatsapp_groups: [],
        chat_messages: [outbound({})],
      });

      assertEquals(await isOwnGroupEcho(db, CHECK), false);
      assertEquals(calls.length, 1);
    });
  },
});
