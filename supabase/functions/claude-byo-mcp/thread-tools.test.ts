import { assertEquals } from "jsr:@std/assert@1";
import { REPLY_TOOL_DEFS, replyHandler } from "./reply-tools.ts";

const ctx = { tenantId: "org-1", userId: "user-1", scope: "read" as const };

/** What the tool asked the database for and returned, when the database answers so. */
async function call(
  name: string,
  args: Record<string, unknown>,
  answer: Response,
) {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body)) });
    return Promise.resolve(answer);
  };
  try {
    return { result: await replyHandler(name)?.(ctx, args), calls };
  } finally {
    globalThis.fetch = realFetch;
  }
}

Deno.test("both thread tools are listed", () => {
  const names = REPLY_TOOL_DEFS.map((tool) => tool.name);
  assertEquals(names.includes("my_thread_read"), true);
  assertEquals(names.includes("my_thread_log"), true);
});

Deno.test("my_thread_read reads as the signed-in member only", async () => {
  const { result, calls } = await call(
    "my_thread_read",
    { limit: 900, user_id: "user-2", p_user_id: "user-2" },
    Response.json([{ content: "היי" }]),
  );
  assertEquals(result, { messages: [{ content: "היי" }] });
  assertEquals(calls[0].url.endsWith("/rpc/own_claude_thread_read"), true);
  assertEquals(calls[0].body, {
    p_tenant_id: "org-1",
    p_user_id: "user-1",
    p_limit: 200,
  });
});

Deno.test("my_thread_log keeps one exchange", async () => {
  const { result, calls } = await call(
    "my_thread_log",
    { ref: "a-1", user_text: "נחתם", answer: "רשמתי" },
    Response.json({ saved: 2 }),
  );
  assertEquals(result, { ok: true });
  assertEquals(calls[0].body, {
    p_tenant_id: "org-1",
    p_user_id: "user-1",
    p_ref: "a-1",
    p_owner_text: "נחתם",
    p_answer: "רשמתי",
  });
});

Deno.test("a refusal is told in the database's words", async () => {
  const message = "own claude thread: no active connection";
  const { result } = await call(
    "my_thread_read",
    {},
    Response.json({ code: "P0001", message }, { status: 400 }),
  );
  assertEquals(result, { error: message });
});
