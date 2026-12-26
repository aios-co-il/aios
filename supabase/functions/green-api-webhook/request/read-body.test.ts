import { assert, assertEquals } from "jsr:@std/assert@1";
import { readWebhookBody } from "./read-body.ts";

Deno.test(
  "readWebhookBody drops NUL characters from nested strings",
  async () => {
    const body = JSON.stringify({
      typeWebhook: "incomingMessageReceived",
      instanceData: { idInstance: 7 },
      messageData: {
        extendedTextMessageData: { text: "a\u0000b", description: "\u0000" },
        list: ["x\u0000", 3, null, true],
      },
    });
    const read = await readWebhookBody(
      new Request("http://local", { method: "POST", body }),
    );
    assert(read.ok);
    const parsed = read.body;
    assertEquals(JSON.stringify(parsed).includes("\\u0000"), false);
    const data = parsed.messageData as unknown as {
      extendedTextMessageData: { text: string; description: string };
      list: Array<unknown>;
    };
    assertEquals(data.extendedTextMessageData.text, "ab");
    assertEquals(data.extendedTextMessageData.description, "");
    assertEquals(data.list, ["x", 3, null, true]);
    assertEquals(parsed.instanceData?.idInstance, 7);
  },
);
