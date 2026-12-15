import { assertEquals } from "jsr:@std/assert@1";
import { createVoiceNoteHandler } from "./handler.ts";
import {
  fakeDeps,
  LINE_ID,
  SERVICE_KEY,
  TENANT,
  voiceRequest,
} from "./handler.test-fixture.ts";

Deno.test("send-manus-wa-voice recorded note (aios#1671)", async (t) => {
  const recorded = {
    tenant_id: TENANT,
    integration_id: LINE_ID,
    to: "972501234567@c.us",
    audio_url: "https://api.aios.co.il/storage/v1/object/sign/x.ogg?token=t",
  };

  await t.step(
    "sends the link as it is, without speech or a copy",
    async () => {
      let spoken = 0;
      let stored = 0;
      const { deps, sent } = fakeDeps({
        speak: () => {
          spoken++;
          return Promise.resolve(new Uint8Array([1]));
        },
        storeAudio: () => {
          stored++;
          return Promise.resolve("https://files/voice.ogg");
        },
      });

      const res = await createVoiceNoteHandler(deps)(
        voiceRequest(`Bearer ${SERVICE_KEY}`, recorded),
      );

      assertEquals(res.status, 200);
      assertEquals([spoken, stored], [0, 0]);
      assertEquals(
        sent.map((s) => s.fileUrl),
        [recorded.audio_url],
      );
    },
  );

  await t.step("refuses a link that is not https", async () => {
    const { deps, sent } = fakeDeps();

    const res = await createVoiceNoteHandler(deps)(
      voiceRequest(`Bearer ${SERVICE_KEY}`, {
        ...recorded,
        audio_url: "http://x/a.ogg",
      }),
    );

    assertEquals(res.status, 400);
    assertEquals(sent, []);
  });

  await t.step("a rejected send answers 502", async () => {
    const { deps } = fakeDeps({ sendFile: () => Promise.resolve(false) });

    const res = await createVoiceNoteHandler(deps)(
      voiceRequest(`Bearer ${SERVICE_KEY}`, recorded),
    );

    assertEquals(res.status, 502);
  });
});
