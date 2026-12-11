import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import { GROUP_ECHO_WINDOW_MS, isOwnGroupEcho } from "./group-echo.ts";

type Row = Record<string, unknown>;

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

/** An outbound chat_messages row with these overrides. */
function outbound(extra: Row): Row {
  return {
    id: crypto.randomUUID(),
    tenant_id: TENANT,
    group_id: GROUP_ROW,
    direction: "outbound",
    provider: "manus_wa",
    message_text: "שלום לכולם",
    created_at: RECENT,
    ...extra,
  };
}

/**
 * A real client over a fake PostgREST that applies eq, in and gte filters, records each
 * query string, and answers 400 to `eq.null` on a uuid column as PostgREST does.
 */
function fakeDb(tables: Record<string, Array<Row>>) {
  const queries: Array<string> = [];

  /** Answers one request from the fixture tables. */
  function answer(request: Request): Response {
    const url = new URL(request.url);
    queries.push(url.search);
    const filters = [...url.searchParams].filter(
      ([column]) => !["select", "limit"].includes(column),
    );
    if (filters.some(([, value]) => value === "eq.null")) {
      const message = 'invalid input syntax for type uuid: "null"';
      return Response.json({ code: "22P02", message }, { status: 400 });
    }
    const table = url.pathname.split("/").pop() ?? "";
    const rows = (tables[table] ?? []).filter((row) =>
      filters.every(([column, value]) => passes(row[column], value)),
    );
    const limit = url.searchParams.get("limit");
    return Response.json(limit ? rows.slice(0, Number(limit)) : rows);
  }

  const db = createClient<Database>("http://echo-db.test", "service-role-key", {
    global: {
      fetch: (resource, init) =>
        Promise.resolve(answer(new Request(resource, init))),
    },
    auth: { persistSession: false },
  });
  return { db, queries };
}

/** Whether a cell passes one PostgREST filter of the kinds the guard sends. */
function passes(cell: unknown, filter: string): boolean {
  if (filter.startsWith("eq.")) {
    return String(cell) === filter.slice(3);
  }
  if (filter.startsWith("gte.")) {
    return String(cell) >= filter.slice(4);
  }
  if (filter.startsWith("in.(")) {
    const values = filter
      .slice(4, -1)
      .split(",")
      .map((v) => v.replace(/^"|"$/g, ""));
    return values.includes(String(cell));
  }
  return false;
}

const CHECK = {
  tenantIds: [TENANT],
  groupChatId: GROUP_CHAT,
  messageText: "שלום לכולם",
  now: NOW,
};

Deno.test("isOwnGroupEcho", async (t) => {
  await t.step(
    "matches our outbound to the same group in the window",
    async () => {
      const { db, queries } = fakeDb({
        whatsapp_groups: GROUPS,
        chat_messages: [outbound({})],
      });

      assertEquals(await isOwnGroupEcho(db, CHECK), true);
      assertEquals(
        queries.some((query) => query.includes("eq.null")),
        false,
      );
    },
  );

  await t.step("keeps a message when the outbound went elsewhere", async () => {
    const { db } = fakeDb({
      whatsapp_groups: GROUPS,
      chat_messages: [
        outbound({ group_id: null }),
        outbound({ group_id: OTHER_GROUP_ROW }),
        outbound({ tenant_id: OTHER_TENANT }),
      ],
    });

    assertEquals(await isOwnGroupEcho(db, CHECK), false);
  });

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

  await t.step("keeps the message when the group is unknown", async () => {
    const { db, queries } = fakeDb({
      whatsapp_groups: [],
      chat_messages: [outbound({})],
    });

    assertEquals(await isOwnGroupEcho(db, CHECK), false);
    assertEquals(queries.length, 1);
  });
});
