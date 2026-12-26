import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { executeBridgeTool, isBridgeTool } from "./bridge.ts";
import type { BridgeContext } from "./bridge-schema.ts";
import type { BridgeRpcClient } from "./bridge-store.ts";

type Row = {
  id: string;
  tenant_id: string;
  user_id: string;
  sender: string;
  recipient: string;
  body: string;
  read: boolean;
  kind: string;
};

/** In-memory fake of the bridge_send and bridge_poll RPCs. */
function fakeDb(): { db: BridgeRpcClient; rows: Array<Row> } {
  const rows: Array<Row> = [];
  const db: BridgeRpcClient = {
    async rpc(fn, args) {
      if (fn === "bridge_send") {
        const row: Row = {
          id: `00000000-0000-0000-0000-00000000000${rows.length + 1}`,
          tenant_id: String(args.p_tenant_id),
          user_id: String(args.p_user_id),
          sender: String(args.p_sender),
          recipient: String(args.p_recipient),
          body: String(args.p_body),
          read: false,
          kind: String(args.p_kind),
        };
        rows.push(row);
        return { data: { id: row.id }, error: null };
      }
      const mine = rows.filter(
        (r) =>
          r.tenant_id === args.p_tenant_id &&
          r.user_id === args.p_user_id &&
          r.recipient === args.p_inbox &&
          !r.read,
      );
      mine.forEach((r) => (r.read = true));
      return {
        data: mine.map((r) => ({
          id: r.id,
          from: r.sender,
          kind: r.kind,
          body: r.body,
          reply_to: null,
          created_at: "2026-12-22T08:00:00.000Z",
        })),
        error: null,
      };
    },
  };
  return { db, rows };
}

const CLAUDE: BridgeContext = {
  tenantId: "t-a",
  userId: "u-1",
  caller: "agent",
};
const GROK: BridgeContext = { tenantId: "t-a", userId: "u-1", caller: "grok" };
const CODEX: BridgeContext = {
  tenantId: "t-a",
  userId: "u-1",
  caller: "codex",
};
const OTHER_TENANT: BridgeContext = {
  tenantId: "t-b",
  userId: "u-1",
  caller: "grok",
};

Deno.test(
  "claude sends, grok polls once, then the inbox is empty",
  async () => {
    const { db } = fakeDb();
    await executeBridgeTool(db, CLAUDE, "bridge_send", {
      to: "grok",
      body: "בדוק את PR 5",
    });
    const first = await executeBridgeTool(db, GROK, "bridge_poll", {});
    assertEquals(first, {
      inbox: "grok",
      count: 1,
      messages: [
        {
          id: "00000000-0000-0000-0000-000000000001",
          from: "claude",
          kind: "message",
          body: "בדוק את PR 5",
          reply_to: null,
          created_at: "2026-12-22T08:00:00.000Z",
        },
      ],
    });
    const second = await executeBridgeTool(db, GROK, "bridge_poll", {});
    assertEquals((second as { count: number }).count, 0);
  },
);

Deno.test(
  "sender and tenant come from the trusted context, not the arguments",
  async () => {
    const { db, rows } = fakeDb();
    await executeBridgeTool(db, GROK, "bridge_send", {
      body: "מוכן",
      tenant_id: "t-b",
      user_id: "u-9",
      sender: "claude",
      to: "claude",
    });
    assertEquals(
      [rows[0].tenant_id, rows[0].user_id, rows[0].sender, rows[0].recipient],
      ["t-a", "u-1", "grok", "claude"],
    );
    const other = await executeBridgeTool(db, OTHER_TENANT, "bridge_poll", {});
    assertEquals((other as { count: number }).count, 0);
  },
);

Deno.test("rejects an empty or oversized body and a bad reply_to", async () => {
  const { db } = fakeDb();
  await assertRejects(() =>
    executeBridgeTool(db, CLAUDE, "bridge_send", { to: "grok", body: "  " }),
  );
  await assertRejects(() =>
    executeBridgeTool(db, CLAUDE, "bridge_send", {
      to: "grok",
      body: "x".repeat(4001),
    }),
  );
  await assertRejects(() =>
    executeBridgeTool(db, CLAUDE, "bridge_send", {
      body: "ok",
      reply_to: "nope",
    }),
  );
});

Deno.test("an RPC error is thrown, not swallowed", async () => {
  const db: BridgeRpcClient = {
    rpc: async () => ({ data: null, error: { message: "boom" } }),
  };
  await assertRejects(
    () => executeBridgeTool(db, CLAUDE, "bridge_poll", {}),
    Error,
    "boom",
  );
});

Deno.test("isBridgeTool matches only the two bridge tools", () => {
  assertEquals(
    [
      isBridgeTool("bridge_send"),
      isBridgeTool("bridge_poll"),
      isBridgeTool("team_brief"),
    ],
    [true, true, false],
  );
});

Deno.test(
  "codex joins as a third party and the recipient must be another party",
  async () => {
    const { db } = fakeDb();
    await executeBridgeTool(db, CODEX, "bridge_send", {
      to: "claude",
      body: "שלום",
    });
    const claude = await executeBridgeTool(db, CLAUDE, "bridge_poll", {});
    assertEquals(
      (claude as { messages: Array<{ from: string }> }).messages[0].from,
      "codex",
    );
    const grok = await executeBridgeTool(db, GROK, "bridge_poll", {});
    assertEquals((grok as { count: number }).count, 0);
    await assertRejects(() =>
      executeBridgeTool(db, CODEX, "bridge_send", { to: "codex", body: "x" }),
    );
    await assertRejects(() =>
      executeBridgeTool(db, CODEX, "bridge_send", { body: "x" }),
    );
  },
);

Deno.test("a task keeps its kind and an unknown kind is rejected", async () => {
  const { db } = fakeDb();
  const task = (await executeBridgeTool(db, CLAUDE, "bridge_send", {
    to: "grok",
    kind: "task",
    body: "בדוק את הדוח",
  })) as { id: string; kind: string };
  assertEquals(task.kind, "task");
  const got = (await executeBridgeTool(db, GROK, "bridge_poll", {})) as {
    messages: Array<{ kind: string }>;
  };
  assertEquals(got.messages[0].kind, "task");
  await assertRejects(() =>
    executeBridgeTool(db, GROK, "bridge_send", {
      to: "claude",
      kind: "order",
      body: "x",
    }),
  );
});
