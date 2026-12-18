import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { sendManusText } from "./send-text.ts";

type Sent = { url: string; body: unknown };

async function capture(settings: unknown, chatId: string): Promise<Sent> {
  const original = globalThis.fetch;
  let sent: Sent = { url: "", body: null };
  globalThis.fetch = ((url: string, init: RequestInit) => {
    sent = { url, body: JSON.parse(String(init.body)) };
    return Promise.resolve(new Response("{}"));
  }) as typeof fetch;
  try {
    await sendManusText(
      { settings, instanceId: "inst1", apiKey: "k" },
      chatId,
      "hi",
    );
  } finally {
    globalThis.fetch = original;
  }
  return sent;
}

Deno.test(
  "a person is sent to by digits through the default gateway",
  async () => {
    const sent = await capture({}, "+972 54-123@c.us");
    assertEquals(
      sent.url,
      "https://whatsappgw-pzpyrrww.manus.space/api/v1/instances/inst1/send/text",
    );
    assertEquals(sent.body, { to: "97254123", body: "hi" });
  },
);

Deno.test("a group is sent to by its id", async () => {
  const sent = await capture({}, "120363@g.us");
  assertEquals(sent.url.endsWith("/instances/inst1/send/group"), true);
  assertEquals(sent.body, { groupId: "120363@g.us", body: "hi" });
});

Deno.test(
  "a disallowed line gateway_url refuses without calling the gateway",
  async () => {
    let fetches = 0;
    const original = globalThis.fetch;
    globalThis.fetch = (() => {
      fetches++;
      return Promise.resolve(new Response("{}"));
    }) as typeof fetch;
    try {
      const res = await sendManusText(
        {
          settings: { gateway_url: "https://evil.example.com" },
          instanceId: "inst1",
          apiKey: "k",
          integrationId: "line-1",
        },
        "+1",
        "hi",
      );
      assertEquals(res.status, 400);
      assertEquals(await res.json(), {
        error: "line_gateway_refused",
        reason: "host_not_allowed",
        host: "evil.example.com",
        integrationId: "line-1",
      });
      assertEquals(fetches, 0);
    } finally {
      globalThis.fetch = original;
    }
  },
);
