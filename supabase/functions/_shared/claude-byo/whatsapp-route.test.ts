import { assert, assertEquals } from "jsr:@std/assert@1";
import { inbound } from "../project-routes/private.test-fixture.ts";
import type { DbClient } from "../supabase-clients.ts";
import {
  routeOrgClaudeOrDirect,
  routeToTenantClaude,
  type TenantClaudeMessage,
} from "./whatsapp-route.ts";

const MINUTE_MS = 60_000;

/** The time that many minutes ago. */
function ago(minutes: number): string {
  return new Date(Date.now() - minutes * MINUTE_MS).toISOString();
}

/** A private message from Felix's phone on his org's line. */
function message(messageText: string): TenantClaudeMessage {
  return {
    tenantId: "org",
    integrationId: "line",
    senderPhone: "972501234567",
    messageText,
    outgoing: false,
  };
}

type LastRequest = {
  route_id: string;
  created_at: string;
  replied_at: string | null;
  follow_up_ended_at: string | null;
};

/** A database fake: the org's one route, the chat's last request and stored messages. */
function fakeDb(
  options: {
    wakeWord?: string;
    /** The line the org's routine is connected to; any line when left out. */
    line?: string;
    last?: LastRequest;
    chat?: Array<Record<string, unknown>>;
    chatError?: string;
    fireError?: string;
  } = {},
) {
  const fired: Array<string> = [];
  const filters: Array<string> = [];
  const updates: Array<unknown> = [];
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
        const link = { integration_id: options.line ?? null, user_id: "dani" };
        const row = { id: "r1", wake_word, allowed_phones, link };
        return { data: [row], error: null };
      }
      if (table === "chat_messages") {
        return options.chatError
          ? { data: null, error: { message: options.chatError } }
          : { data: options.chat ?? [], error: null };
      }
      return { data: options.last ?? null, error: null };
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
  /** The fire RPC. */
  function rpc(_name: string, args: { p_message: string }) {
    fired.push(args.p_message);
    return Promise.resolve(
      options.fireError
        ? { data: null, error: { message: options.fireError } }
        : { data: "request-1", error: null },
    );
  }
  return {
    db: { from, rpc } as unknown as DbClient,
    fired,
    filters,
    updates,
  };
}

const RECENT: LastRequest = {
  route_id: "r1",
  created_at: ago(50),
  replied_at: ago(10),
  follow_up_ended_at: null,
};

Deno.test("routeToTenantClaude follow-ups", async (t) => {
  await t.step("follow without the wake word for 30 minutes", async () => {
    const { db, fired, filters } = fakeDb({ last: RECENT });
    const outcome = await routeToTenantClaude(db, message("ומה עם מחר?"));
    assert(outcome.matched);
    assertEquals(fired, ["ומה עם מחר?"]);
    for (const filter of [
      "tenant_id=org",
      "integration_id=line",
      "chat_phone=972501234567",
    ]) {
      assert(filters.includes(`tenant_claude_requests.${filter}`), filter);
    }
  });

  await t.step("end after 30 quiet minutes or once ended", async () => {
    for (const last of [
      { ...RECENT, replied_at: ago(31) },
      { ...RECENT, follow_up_ended_at: ago(1) },
      { ...RECENT, route_id: "switched-off" },
      undefined,
    ]) {
      const { db, fired } = fakeDb({ last });
      const outcome = await routeToTenantClaude(db, message("ומה עם מחר?"));
      assertEquals(outcome, { matched: false });
      assertEquals(fired, []);
    }
  });

  await t.step("naming Carmen returns the chat to her", async () => {
    const { db, fired, updates } = fakeDb({ last: RECENT });
    const outcome = await routeToTenantClaude(db, message("כרמן, מה השעה?"));
    assertEquals(outcome, { matched: false });
    assertEquals(fired, []);
    assertEquals(updates.length, 1);
  });

  await t.step("leave approvals, pictures and other phones alone", async () => {
    for (const other of [
      message("כן 0518"),
      { ...message("מה זה?"), picture: {} },
      { ...message("ומה עם מחר?"), senderPhone: "972509999999" },
      { ...message("ומה עם מחר?"), outgoing: true },
    ]) {
      const { db, fired } = fakeDb({ last: RECENT });
      const outcome = await routeToTenantClaude(db, other);
      assertEquals(outcome, { matched: false });
      assertEquals(fired, []);
    }
  });
});

Deno.test("a routine connected to one line answers only there", async () => {
  for (const text of ["קלוד מה איתו?", "ומה עם מחר?"]) {
    const own = fakeDb({ line: "line", last: RECENT });
    assert((await routeToTenantClaude(own.db, message(text))).matched, text);

    const other = fakeDb({ line: "other-line", last: RECENT });
    const outcome = await routeToTenantClaude(other.db, message(text));
    assertEquals(outcome, { matched: false }, text);
    assertEquals(other.fired, []);
  }
});

Deno.test("routeToTenantClaude fires the chat's recent messages", async (t) => {
  /** One stored message of the chat. */
  function stored(direction: string, message_text: string, minutes: number) {
    const id = `${direction}-${minutes}`;
    return {
      id,
      direction,
      message_text,
      send_kind: null,
      created_at: ago(minutes),
    };
  }

  await t.step("before the new one, without repeating it", async () => {
    const { db, fired, filters } = fakeDb({
      chat: [
        stored("inbound", "קלוד מה איתו?", 0),
        stored("outbound", "דני ביקש הצעה", 4),
        stored("inbound", "קלוד מי התקשר?", 5),
      ],
    });
    await routeToTenantClaude(db, message("קלוד מה איתו?"));
    assertEquals(
      fired[0],
      "ההודעות הקודמות בשיחה, לרקע בלבד:\nהמשתמש: קלוד מי התקשר?\nכרמן: דני ביקש הצעה\n\n" +
        "ההודעה החדשה, לענות עליה:\nמה איתו?",
    );
    assert(filters.includes("chat_messages.tenant_id=org"));
    assert(filters.includes("chat_messages.integration_id=line"));
    assert(filters.includes("chat_messages.group_id=null"));
  });

  await t.step("fires the message alone when they are unread", async () => {
    const { db, fired } = fakeDb({ chatError: "timeout" });
    await routeToTenantClaude(db, message("🎤 קלוד מה איתו?"));
    assertEquals(fired, ["(תמלול של הודעה קולית) מה איתו?"]);
  });
});

Deno.test(
  "routeToTenantClaude puts 👀 only on what it takes, even if it fails",
  async () => {
    const taken = inbound();
    const { db } = fakeDb({ fireError: "no key" });
    const failed = await routeToTenantClaude(db, {
      ...message("קלוד מה איתו?"),
      inbound: taken.handle,
    });
    assert(failed.matched && !failed.fired);
    assertEquals(taken.reactions, ["👀"]);

    const left = inbound();
    await routeToTenantClaude(db, {
      ...message("שלום"),
      inbound: left.handle,
    });
    assertEquals(left.reactions, []);
  },
);

Deno.test(
  "routeOrgClaudeOrDirect asks for ❌ when the fire failed",
  async () => {
    const { db } = fakeDb({ fireError: "no key" });
    const routed = await routeOrgClaudeOrDirect(db, {
      ...message("קלוד מה איתו?"),
      connectionUserId: null,
    });
    assert(routed.handled);
    assertEquals(routed.reaction, "❌");
    assertEquals(routed.ackSenderUserId, "dani");
  },
);

Deno.test("a voice question is marked on its own org's request", async () => {
  const spoken = fakeDb();
  await routeToTenantClaude(spoken.db, message("🎤 קלוד מה המצב"));
  assertEquals(spoken.updates, [{ voice_note: true }]);
  assert(spoken.filters.includes("tenant_claude_requests.tenant_id=org"));
  assert(spoken.filters.includes("tenant_claude_requests.id=request-1"));

  const written = fakeDb();
  await routeToTenantClaude(written.db, message("קלוד מה המצב"));
  assertEquals(written.updates, []);
});
