import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  approvalMessage,
  whatsAppApprovalNotifier,
} from "./approval-message.ts";

const queued = {
  tenantId: "t1",
  approvalId: "f662dec5-0000-4000-8000-000000000000",
  caller: "claude",
  name: "send_message",
  args: { contact_type: "group", contact_id: "g1", message_text: "היי קרן" },
};

Deno.test(
  "approvalMessage shows the tool, target, text and how to approve",
  () => {
    const text = approvalMessage(queued);
    assert(text.includes("send_message"));
    assert(text.includes("contact_type: group, contact_id: g1"));
    assert(text.includes("היי קרן"));
    assert(text.includes("(בקשה f662dec5)"));
  },
);

Deno.test("approvalMessage cuts a long text", () => {
  const text = approvalMessage({
    ...queued,
    args: { message_text: "א".repeat(2000) },
  });
  assert(text.includes(`${"א".repeat(1200)}…`));
  assert(!text.includes("א".repeat(1201)));
});

Deno.test(
  "whatsAppApprovalNotifier posts to claude-notify and never throws",
  async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const env = (name: string) =>
      ({ SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "k" })[
        name
      ];
    await whatsAppApprovalNotifier(env, (url, init) => {
      calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
      return Promise.resolve(new Response("{}", { status: 200 }));
    })(queued);
    assertEquals(calls[0].url, "https://x.test/functions/v1/claude-notify");
    assertEquals(calls[0].body.tenant_id, "t1");

    await whatsAppApprovalNotifier(env, () =>
      Promise.reject(new Error("down")),
    )(queued);
    await whatsAppApprovalNotifier(
      () => undefined,
      () => {
        throw new Error("must not be called");
      },
    )(queued);
  },
);
