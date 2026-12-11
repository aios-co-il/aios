import { assert, assertEquals } from "jsr:@std/assert@1";
import { groupReactionAuthor, manusInbound } from "./inbound-message.ts";

const PAYLOAD = {
  instanceId: "inst-1",
  messageId: "MSG1",
  chatId: "972521234567@s.whatsapp.net",
  quotedBody: "📣 *שיווק*\nהקמפיין עלה",
};

/** A gateway fake that records each request and answers with the status. */
function gateway(status = 200) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetcher = ((url: string, init: RequestInit) => {
    calls.push({ url, init });
    return Promise.resolve(new Response("{}", { status }));
  }) as typeof fetch;
  return { calls, fetcher };
}

Deno.test("manusInbound", async (t) => {
  await t.step("reads the quote and reacts through the gateway", async () => {
    const { calls, fetcher } = gateway();
    const inbound = manusInbound(PAYLOAD, "key-1", fetcher);
    assertEquals(inbound.quotedBody, PAYLOAD.quotedBody);
    assertEquals(await inbound.react("👀"), true);
    assertEquals(
      calls[0].url,
      "https://whatsappgw-pzpyrrww.manus.space/api/v1/instances/inst-1/send/reaction",
    );
    assertEquals(
      (calls[0].init.headers as Record<string, string>)["X-Api-Key"],
      "key-1",
    );
    assertEquals(JSON.parse(String(calls[0].init.body)), {
      to: PAYLOAD.chatId,
      messageId: "MSG1",
      emoji: "👀",
    });
  });

  await t.step("tries once more after a timed-out reaction", async () => {
    let calls = 0;
    const fetcher = (() => {
      calls++;
      return calls === 1
        ? Promise.reject(new DOMException("timed out", "TimeoutError"))
        : Promise.resolve(new Response("{}", { status: 200 }));
    }) as typeof fetch;
    assertEquals(
      await manusInbound(PAYLOAD, "key-1", fetcher).react("👀"),
      true,
    );
    assertEquals(calls, 2);
  });

  await t.step("gives up after the second dropped call", async () => {
    let calls = 0;
    const fetcher = (() => {
      calls++;
      return Promise.reject(new TypeError("network"));
    }) as typeof fetch;
    assertEquals(
      await manusInbound(PAYLOAD, "key-1", fetcher).react("👀"),
      false,
    );
    assertEquals(calls, 2);
  });

  await t.step("does not retry a refused reaction", async () => {
    const { calls, fetcher } = gateway(404);
    await manusInbound(PAYLOAD, "key-1", fetcher).react("👀");
    assertEquals(calls.length, 1);
  });

  await t.step("reports a gateway without reactions as false", async () => {
    const { fetcher } = gateway(404);
    assertEquals(
      await manusInbound(PAYLOAD, "key-1", fetcher).react("✅"),
      false,
    );
  });

  await t.step(
    "never reacts in a group without its author, or without the message's id",
    async () => {
      const { calls, fetcher } = gateway();
      const group = manusInbound(
        { ...PAYLOAD, chatId: "1203@g.us" },
        "key-1",
        fetcher,
      );
      const unnamed = manusInbound(
        { ...PAYLOAD, messageId: undefined },
        "key-1",
        fetcher,
      );
      assertEquals(await group.react("👀"), false);
      assertEquals(await unnamed.react("👀"), false);
      assertEquals(calls, []);
    },
  );

  await t.step("has no quote when the gateway sent none", () => {
    const { fetcher } = gateway();
    assert(
      manusInbound({ ...PAYLOAD, quotedBody: null }, "k", fetcher)
        .quotedBody === null,
    );
  });
});

const GROUP_PAYLOAD = { ...PAYLOAD, chatId: "120363000000000001@g.us" };
const AUTHOR = "123456789012345@lid";

/** A gateway fake whose answer body is given. */
function answering(body: unknown) {
  const calls: Array<RequestInit> = [];
  const fetcher = ((_url: string, init: RequestInit) => {
    calls.push(init);
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  }) as typeof fetch;
  return { calls, fetcher };
}

Deno.test("manusInbound in a group", async (t) => {
  await t.step("names the author and counts the echoed reaction", async () => {
    const { calls, fetcher } = answering({ ok: true, participant: AUTHOR });
    const inbound = manusInbound(
      GROUP_PAYLOAD,
      "key-1",
      fetcher,
      undefined,
      AUTHOR,
    );
    assertEquals(await inbound.react("👀"), true);
    assertEquals(JSON.parse(String(calls[0].body)), {
      to: GROUP_PAYLOAD.chatId,
      messageId: "MSG1",
      emoji: "👀",
      participant: AUTHOR,
    });
  });

  await t.step(
    "treats a gateway that ignores the author as no reaction",
    async () => {
      const { fetcher } = answering({ ok: true });
      assertEquals(
        await manusInbound(
          GROUP_PAYLOAD,
          "key-1",
          fetcher,
          undefined,
          AUTHOR,
        ).react("👀"),
        false,
      );
    },
  );

  await t.step("leaves a private reaction without an author", async () => {
    const { calls, fetcher } = answering({});
    await manusInbound(PAYLOAD, "key-1", fetcher, undefined, AUTHOR).react(
      "👀",
    );
    assertEquals("participant" in JSON.parse(String(calls[0].body)), false);
  });
});

Deno.test("groupReactionAuthor", async (t) => {
  await t.step("takes the first named JID, skipping the group", () => {
    assertEquals(
      groupReactionAuthor([undefined, "1203@g.us", AUTHOR], "972@c.us"),
      AUTHOR,
    );
  });
  await t.step("falls back to the resolved author, else null", () => {
    assertEquals(groupReactionAuthor([null, 5], "972@c.us"), "972@c.us");
    assertEquals(groupReactionAuthor(["972"], ""), null);
  });
});
