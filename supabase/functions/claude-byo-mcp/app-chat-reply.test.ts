import { assertEquals } from "jsr:@std/assert@1";
import { appChatReply } from "./app-chat-reply.ts";
import { replyHandler } from "./reply-tools.ts";

const ok = {
  request_id: "6ad8f321-25db-4a04-8e44-e57a7c8961b2",
  reply_key: "a".repeat(36),
  text: " שלום ",
};

/** What appChatReply asked the database for, and what it answered, for one org's member. */
async function replyAs(tenantId: string, userId: string, messageId: unknown) {
  const calls: Array<{ url: string; body: unknown }> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body)) });
    return Promise.resolve(Response.json(messageId));
  };
  try {
    const ctx = { tenantId, userId, scope: "read" as const };
    return { result: await appChatReply(ctx, ok), calls };
  } finally {
    globalThis.fetch = realFetch;
  }
}

for (const [org, user] of [
  ["org-1", "user-1"],
  ["org-2", "user-2"],
]) {
  Deno.test(
    `appChatReply writes as ${org}'s own signed-in member`,
    async () => {
      const { result, calls } = await replyAs(org, user, "msg-1");
      assertEquals(result, { ok: true, sent: true });
      assertEquals(calls.length, 1);
      assertEquals(calls[0].url.endsWith("/rpc/tenant_claude_app_reply"), true);
      assertEquals(calls[0].body, {
        p_tenant_id: org,
        p_user_id: user,
        p_request_id: ok.request_id,
        p_reply_key: ok.reply_key,
        p_text: "שלום",
      });
    },
  );
}

Deno.test("appChatReply reports a refused request", async () => {
  const { result } = await replyAs("org-1", "user-1", null);
  assertEquals("error" in (result as object), true);
});

Deno.test(
  "appChatReply refuses bad arguments without calling the database",
  async () => {
    const realFetch = globalThis.fetch;
    let called = false;
    globalThis.fetch = () => {
      called = true;
      return Promise.resolve(Response.json(null));
    };
    try {
      const ctx = {
        tenantId: "org-1",
        userId: "user-1",
        scope: "read" as const,
      };
      const result = await appChatReply(ctx, { ...ok, reply_key: "short" });
      assertEquals("error" in (result as object), true);
      assertEquals(called, false);
    } finally {
      globalThis.fetch = realFetch;
    }
  },
);

Deno.test("replyHandler knows both reply tools and nothing else", () => {
  assertEquals(typeof replyHandler("whatsapp_reply"), "function");
  assertEquals(typeof replyHandler("app_chat_reply"), "function");
  assertEquals(replyHandler("toString"), null);
  assertEquals(replyHandler("list_leads"), null);
});
