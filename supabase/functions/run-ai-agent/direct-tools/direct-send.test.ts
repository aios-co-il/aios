import { assertEquals } from "jsr:@std/assert@1";
import { DIRECT_SEND_ACTION } from "./direct-send-log.ts";
import {
  call,
  fixture,
  LEAD,
  requests,
  sentBody,
  USER,
} from "./direct-send.test-fixture.ts";

Deno.test(
  "a send to a lead goes out at once, is logged and copied to David",
  async () => {
    const test = fixture();
    const args = {
      contact_type: "lead",
      contact_id: LEAD,
      message_text: "נדבר מחר",
    };

    const response = await test.send(
      test.context.supabase,
      call(test.runs, args),
    );

    const body = await sentBody(response);
    assertEquals(body.result, { sent_to: "יוסי", sent_directly: true });
    assertEquals(test.runs.length, 1);
    assertEquals(requests(test.calls), [
      "GET /rest/v1/leads",
      "POST /rest/v1/rpc/resolve_send_recipient",
      "HEAD /rest/v1/agent_approval_queue",
      "POST /rest/v1/agent_approval_queue",
      "PATCH /rest/v1/agent_approval_queue",
    ]);
    const logged = test.calls[3].body as Record<string, unknown>;
    assertEquals(
      [
        logged.action_type,
        logged.status,
        logged.approved_by,
        logged.tool_input,
      ],
      [DIRECT_SEND_ACTION, "executing", USER, args],
    );
    assertEquals((test.calls[4].body as { status: string }).status, "executed");
    assertEquals(
      test.copies.map((c) => [c.approvalId, c.args.recipient_name]),
      [["log", "יוסי"]],
    );
  },
);

Deno.test(
  "the kill switch and the hourly limit send everything to the queue",
  async () => {
    const args = {
      contact_type: "lead",
      contact_id: LEAD,
      message_text: "היי",
    };
    const off = fixture({ env: { CARMEN_MCP_DIRECT_SEND: "off" } });
    const full = fixture({
      sentThisHour: 2,
      env: { CARMEN_MCP_DIRECT_SEND_PER_HOUR: "2" },
    });

    assertEquals(
      await off.send(off.context.supabase, call(off.runs, args)),
      null,
    );
    assertEquals(off.calls, []);
    assertEquals(
      await full.send(full.context.supabase, call(full.runs, args)),
      null,
    );
    assertEquals(full.runs, []);
  },
);

Deno.test("a failed lookup queues the call instead of sending", async () => {
  const test = fixture({
    resolved: new Response(JSON.stringify({ message: "down" }), {
      status: 500,
    }),
  });

  const response = await test.send(
    test.context.supabase,
    call(test.runs, {
      contact_type: "lead",
      contact_id: LEAD,
      message_text: "היי",
    }),
  );

  assertEquals(response, null);
  assertEquals(test.runs, []);
});

Deno.test(
  "a send the tool refuses is logged as failed and not copied",
  async () => {
    const test = fixture();

    const response = await test.send(
      test.context.supabase,
      call(
        test.runs,
        { contact_type: "lead", contact_id: LEAD, message_text: "היי" },
        { success: false, error: "לא נמצא מספר טלפון" },
      ),
    );

    assertEquals((await sentBody(response)).result.error, "לא נמצא מספר טלפון");
    assertEquals(
      (test.calls[test.calls.length - 1].body as { status: string }).status,
      "failed",
    );
    assertEquals(test.copies, []);
  },
);

Deno.test("other approval tools never skip the queue", async () => {
  const test = fixture();

  const response = await test.send(test.context.supabase, {
    ...call(test.runs, { contact_type: "lead", contact_id: LEAD }),
    name: "send_whatsapp_to_staff",
  });

  assertEquals(response, null);
  assertEquals(test.calls, []);
});
