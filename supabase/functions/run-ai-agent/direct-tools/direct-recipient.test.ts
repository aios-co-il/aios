import { assertEquals } from "jsr:@std/assert@1";
import {
  call,
  fixture,
  GROUP,
  LEAD,
  type Resolved,
  sentBody,
} from "./direct-send.test-fixture.ts";

// directRecipient through directSender: the recipient kind decides between
// the queue and a send at once.
Deno.test(
  "a client, an unknown number or a client's group waits in the queue",
  async () => {
    const cases: Array<[Record<string, unknown>, Resolved | undefined]> = [
      [{ contact_type: "client", contact_id: LEAD }, undefined],
      [
        { contact_type: "phone", contact_id: "0529999999" },
        { recipient_kind: "unknown" },
      ],
      [
        { contact_type: "phone", contact_id: "0529999999" },
        { recipient_kind: "client" },
      ],
      [
        { contact_type: "group", contact_id: GROUP },
        { recipient_kind: "client_group" },
      ],
      [
        { contact_type: "group", contact_id: GROUP },
        { recipient_kind: "unknown", ambiguous: true },
      ],
    ];

    for (const [args, resolved] of cases) {
      const test = fixture({ resolved });

      const response = await test.send(
        test.context.supabase,
        call(test.runs, { ...args, message_text: "היי" }),
      );

      assertEquals(response, null, JSON.stringify(args));
      assertEquals(test.runs, []);
      assertEquals(
        test.calls.filter(
          (c) => c.method === "POST" && c.url.includes("agent_approval_queue"),
        ),
        [],
      );
    }
  },
);

Deno.test("staff by phone and a team group go out at once", async () => {
  const cases: Array<[Record<string, unknown>, Resolved]> = [
    [
      { contact_type: "phone", contact_id: "0501111111" },
      { recipient_kind: "staff" },
    ],
    [
      { contact_type: "phone", contact_id: "0501111111" },
      { recipient_kind: "client", sender_staff: true },
    ],
    [
      { contact_type: "group", contact_id: GROUP },
      { recipient_kind: "unknown" },
    ],
  ];

  for (const [args, resolved] of cases) {
    const test = fixture({ resolved });

    const response = await test.send(
      test.context.supabase,
      call(test.runs, { ...args, message_text: "היי" }),
    );

    assertEquals((await sentBody(response)).result.sent_directly, true);
    assertEquals(test.runs.length, 1);
  }
});
