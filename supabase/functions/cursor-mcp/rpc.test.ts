import { assertEquals } from "jsr:@std/assert@1";
import { handleRpcMessage, type RpcCtx } from "./rpc.ts";

const replyOnly: RpcCtx = {
  tenantId: null,
  agentId: null,
  grokMode: false,
  replyOnly: true,
};

Deno.test("reply-only key lists only reply_to_claude_thread", async () => {
  const res = await handleRpcMessage(
    { jsonrpc: "2.0", id: 1, method: "tools/list" },
    replyOnly,
    "reply-key",
  );
  const body = await res.json();
  assertEquals(
    body.result.tools.map((t: { name: string }) => t.name),
    ["reply_to_claude_thread"],
  );
});

Deno.test("reply-only key cannot launch an agent", async () => {
  const res = await handleRpcMessage(
    {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "request_dev_task", arguments: { title: "x" } },
    },
    replyOnly,
    "reply-key",
  );
  const body = await res.json();
  assertEquals(body.error.code, -32001);
});
