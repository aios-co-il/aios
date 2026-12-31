import { assertEquals } from "jsr:@std/assert@1";
import { DIRECT_SEND_ACTION } from "./direct-send-log.ts";
import {
  call,
  fixture,
  requests,
  sentBody,
  USER,
} from "./direct-send.test-fixture.ts";

const LEAD = "33333333-3333-4333-8333-333333333333";

const ARGS = {
  contact_type: "lead",
  contact_id: LEAD,
  message_text: "נדבר מחר",
};

Deno.test(
  "a send is logged, runs once and is copied to the requester",
  async () => {
    const test = fixture();

    const response = await test.send(
      test.context.supabase,
      call(test.runs, ARGS),
    );

    const body = await sentBody(response);
    assertEquals(body.result, { sent_to: "יוסי", sent_directly: true });
    assertEquals(test.runs.length, 1);
    assertEquals(requests(test.calls), [
      "HEAD /rest/v1/agent_approval_queue",
      "POST /rest/v1/agent_approval_queue",
      "PATCH /rest/v1/agent_approval_queue",
    ]);
    const logged = test.calls[1].body as Record<string, unknown>;
    assertEquals(
      [
        logged.action_type,
        logged.status,
        logged.approved_by,
        logged.tool_input,
      ],
      [DIRECT_SEND_ACTION, "executing", USER, ARGS],
    );
    assertEquals((test.calls[2].body as { status: string }).status, "executed");
    assertEquals(
      test.copies.map((c) => [c.approvalId, c.args.recipient_name]),
      [["log", "יוסי"]],
    );
  },
);

Deno.test(
  "the kill switch, the hourly limit and a failed count queue the call",
  async () => {
    const off = fixture({ env: { CARMEN_MCP_DIRECT_SEND: "off" } });
    const full = fixture({
      sentThisHour: 2,
      env: { CARMEN_MCP_DIRECT_SEND_PER_HOUR: "2" },
    });
    const down = fixture({
      count: new Response(JSON.stringify({ message: "down" }), { status: 500 }),
    });

    for (const [test, reason] of [
      [off, null],
      [full, "hourly_limit"],
      [down, null],
    ] as const) {
      const response = await test.send(
        test.context.supabase,
        call(test.runs, ARGS),
      );

      assertEquals(response, reason);
      assertEquals(test.runs, []);
      assertEquals(
        test.calls.filter((c) => c.method !== "HEAD"),
        [],
      );
    }
    assertEquals(off.calls, []);
  },
);

Deno.test(
  "a send the tool refuses is logged as failed and not copied",
  async () => {
    const test = fixture();

    const response = await test.send(
      test.context.supabase,
      call(test.runs, ARGS, { success: false, error: "לא נמצא מספר טלפון" }),
    );

    assertEquals((await sentBody(response)).result.error, "לא נמצא מספר טלפון");
    assertEquals(
      (test.calls[test.calls.length - 1].body as { status: string }).status,
      "failed",
    );
    assertEquals(test.copies, []);
  },
);

Deno.test("a blocked repeat is neither copied nor called sent", async () => {
  const test = fixture();
  const duplicate = { sent_to: "יוסי", status: "duplicate", log_id: "first" };

  const response = await test.send(
    test.context.supabase,
    call(test.runs, ARGS, duplicate),
  );

  assertEquals((await sentBody(response)).result, duplicate);
  assertEquals(test.copies, []);
});

Deno.test(
  "the copy names the contact id when the tool names no recipient",
  async () => {
    const test = fixture();

    await test.send(test.context.supabase, call(test.runs, ARGS, { ok: true }));

    assertEquals(test.copies[0].args.recipient_name, LEAD);
  },
);

Deno.test("other tools never go through the wrapper", async () => {
  const test = fixture();

  const response = await test.send(test.context.supabase, {
    ...call(test.runs, ARGS),
    name: "send_whatsapp_to_staff",
  });

  assertEquals(response, null);
  assertEquals(test.calls, []);
});
