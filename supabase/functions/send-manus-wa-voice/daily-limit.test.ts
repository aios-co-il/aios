import { assertEquals } from "jsr:@std/assert@1";
import { createVoiceNoteHandler } from "./handler.ts";
import {
  fakeDeps,
  SERVICE_KEY,
  TENANT,
  voiceRequest,
} from "./handler.test-fixture.ts";

Deno.test("an org past its daily notes is not spoken for", async () => {
  const claimed: Array<string> = [];
  let spoken = 0;
  const { deps, sent } = fakeDeps({
    claimNote: (tenantId) => {
      claimed.push(tenantId);
      return Promise.resolve(false);
    },
    speak: () => {
      spoken++;
      return Promise.resolve(new Uint8Array([1]));
    },
  });

  const res = await createVoiceNoteHandler(deps)(
    voiceRequest(`Bearer ${SERVICE_KEY}`),
  );

  assertEquals(res.status, 429);
  assertEquals(claimed, [TENANT]);
  assertEquals([spoken, sent.length], [0, 0]);
});
