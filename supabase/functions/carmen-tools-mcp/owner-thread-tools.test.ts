import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import {
  guardDb,
  OTHER_TENANT,
  TENANT,
} from "../_shared/client-send/fake-guard-db.ts";
import { callOwnerThreadTool } from "./owner-thread-tools.ts";

const OWNER = { tenantId: TENANT, userId: "owner" };

/** A database with the owner's default route and another member's; records each RPC. */
function threadDb(messages: Array<{ content: string }> = []) {
  const route = {
    tenant_id: TENANT,
    owner_user_id: "owner",
    claude_project_id: "chan_owner",
    active: true,
    is_default: true,
    purpose: "chat",
  };
  const rows = [
    { ...route, is_default: false, claude_project_id: "chan_second" },
    { ...route, owner_user_id: "peer", claude_project_id: "chan_peer" },
    route,
  ];
  const calls: Array<[string, Record<string, unknown>]> = [];
  const { db } = guardDb({ tables: { carmen_project_routes: rows } });
  function rpc(name: string, args: Record<string, unknown>) {
    calls.push([name, args]);
    return Promise.resolve({ data: messages, error: null });
  }
  return { db: { from: db.from.bind(db), rpc } as unknown as typeof db, calls };
}

Deno.test("the thread is the connection's own default project's", async () => {
  const { db, calls } = threadDb();

  await callOwnerThreadTool(db, OWNER, "owner_thread_read", {
    project_id: "chan_peer",
    limit: 900,
  });

  assertEquals(calls, [
    [
      "claude_project_thread",
      { p_project_id: "chan_owner", p_after: undefined, p_limit: 200 },
    ],
  ]);
  const elsewhere = { ...OWNER, tenantId: OTHER_TENANT };
  await assertRejects(() =>
    callOwnerThreadTool(db, elsewhere, "owner_thread_read", {}),
  );
  assertEquals(calls.length, 1);
});

Deno.test("a long thread keeps its newest messages", async () => {
  const messages = ["old", "middle", "new"].map((name) => ({
    content: name + "x".repeat(25_000),
  }));
  const { db } = threadDb(messages);

  const result = await callOwnerThreadTool(db, OWNER, "owner_thread_read", {});

  assertEquals(result, { messages: messages.slice(1), omitted: 1 });
});

Deno.test("an exchange in Claude is kept in the same thread", async () => {
  const { db, calls } = threadDb();

  await callOwnerThreadTool(db, OWNER, "owner_thread_log", {
    ref: "m1",
    owner_text: "סגרי את זה",
    answer: "סגרתי",
  });

  assertEquals(calls, [
    [
      "claude_project_log",
      {
        p_project_id: "chan_owner",
        p_ref: "m1",
        p_owner_text: "סגרי את זה",
        p_answer: "סגרתי",
      },
    ],
  ]);
});

Deno.test("a time that can't be read is refused", async () => {
  const { db } = threadDb();

  await assertRejects(
    () => callOwnerThreadTool(db, OWNER, "owner_thread_read", { after: "x" }),
    Error,
    "after is not a time",
  );
});
