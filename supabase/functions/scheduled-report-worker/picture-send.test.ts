import { assertEquals } from "jsr:@std/assert@1";
import { sendWithPicture } from "./picture-send.ts";
import type { FunctionReply, WhatsAppChannelDeps } from "./whatsapp-channel.ts";

const recipient = { tenantId: "t1", groupId: "g1", integrationId: "wa-1" };
const share = "https://aios.co.il/shared/table/tok-1";

/** Deps whose picture and file send answer as given; records every call. */
function deps(picture: string | null | Error, reply: FunctionReply) {
  const calls: Array<{ name: string; body: Record<string, unknown> }> = [];
  const value: WhatsAppChannelDeps = {
    listSenders: async () => [],
    tenantDefaultId: async () => null,
    callFunction: async (name, body) => {
      calls.push({ name, body });
      return reply;
    },
    reportPicture: async () => {
      if (picture instanceof Error) {
        throw picture;
      }
      return picture;
    },
  };
  return { value, calls };
}

const ok: FunctionReply = { ok: true, status: 200, text: "{}" };

Deno.test(
  "a Manus line sends the picture with the message as caption",
  async () => {
    const d = deps("https://sb.test/signed.jpg", ok);

    const reply = await sendWithPicture(
      d.value,
      "manus_wa",
      recipient,
      "דוח",
      share,
    );

    assertEquals(reply, ok);
    assertEquals(d.calls, [
      {
        name: "send-manus-wa-file",
        body: {
          ...recipient,
          imageUrl: "https://sb.test/signed.jpg",
          mimeType: "image/jpeg",
          caption: "דוח",
        },
      },
    ]);
  },
);

Deno.test(
  "a Green API line, no picture or a failed picture leave the report to text",
  async () => {
    for (const [line, picture] of [
      ["green_api", "https://sb.test/x.jpg"],
      ["manus_wa", null],
      ["manus_wa", new Error("boom")],
    ] as const) {
      const d = deps(picture, ok);

      const reply = await sendWithPicture(
        d.value,
        line,
        recipient,
        "דוח",
        share,
      );

      assertEquals(reply, null);
      assertEquals(d.calls.length, 0);
    }
  },
);

Deno.test(
  "a refused file send falls back to text, an unknown delivery does not",
  async () => {
    const refused = deps("https://sb.test/x.jpg", {
      ok: false,
      status: 502,
      text: "no",
    });
    assertEquals(
      await sendWithPicture(refused.value, "manus_wa", recipient, "דוח", share),
      null,
    );

    const unknown: FunctionReply = { ok: true, status: 202, text: "{}" };
    const timedOut = deps("https://sb.test/x.jpg", unknown);
    assertEquals(
      await sendWithPicture(
        timedOut.value,
        "manus_wa",
        recipient,
        "דוח",
        share,
      ),
      unknown,
    );
  },
);
