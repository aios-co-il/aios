import { assertEquals } from "jsr:@std/assert@1";
import { messageMediaSource } from "./source.ts";

const GREEN_URL =
  "https://do-media-7107.fra1.digitaloceanspaces.com/7107123456/a.jpg";
const MANUS_URL = "https://whatsappgw-pzpyrrww.manus.space/api/v1/media/abc";

Deno.test("messageMediaSource", async (t) => {
  await t.step("a Green API file under the receiving instance", () => {
    const source = messageMediaSource(
      {
        provider: "green_api",
        raw_provider_data: {
          instanceData: { idInstance: 7107123456 },
          messageData: { fileMessageData: { downloadUrl: GREEN_URL } },
        },
      },
      null,
    );

    assertEquals(source, {
      url: GREEN_URL,
      line: { provider: "green_api", instanceId: "7107123456" },
      headers: {},
    });
  });

  await t.step("a Manus file, read with the line's key", () => {
    const source = messageMediaSource(
      {
        provider: "manus_wa",
        raw_provider_data: { message: { videoMessage: { url: MANUS_URL } } },
      },
      "line-key",
    );

    assertEquals(source, {
      url: MANUS_URL,
      line: { provider: "manus_wa" },
      headers: { "X-Api-Key": "line-key" },
    });
  });

  await t.step(
    "none for a Green API message without its instance or file",
    () => {
      assertEquals(
        messageMediaSource(
          {
            provider: "green_api",
            raw_provider_data: {
              messageData: { fileMessageData: { downloadUrl: GREEN_URL } },
            },
          },
          null,
        ),
        null,
      );
      assertEquals(
        messageMediaSource(
          {
            provider: "green_api",
            raw_provider_data: { instanceData: { idInstance: 1 } },
          },
          null,
        ),
        null,
      );
    },
  );

  await t.step("none for another provider or no payload", () => {
    assertEquals(
      messageMediaSource({ provider: "telegram", raw_provider_data: {} }, null),
      null,
    );
    assertEquals(
      messageMediaSource(
        { provider: "green_api", raw_provider_data: null },
        null,
      ),
      null,
    );
  });
});
