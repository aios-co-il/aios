import { assertEquals } from "jsr:@std/assert@1";
import { executeChangeCarmenVoice } from "./change-carmen-voice.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

const CARMEN = { id: "agent-1", name: "כרמן", is_carmen: true, active: true };

Deno.test("a manager changes their own org's Carmen voice", async () => {
  const fixture = executorClient([[CARMEN], []], 200, { isManagerRole: true });

  const result = await executeChangeCarmenVoice(
    { voice: "דלית" },
    fixture.context,
  );

  assertEquals(result, { ok: true, voice: "דלית – טבעית וקלילה" });
  const [read, write] = fixture.calls;
  assertEquals(new URL(read.url).searchParams.get("tenant_id"), "eq.t1");
  assertEquals(write.method, "PATCH");
  assertEquals(write.body, { voice: "dalit" });
  assertEquals(new URL(write.url).searchParams.get("id"), "eq.agent-1");
  assertEquals(new URL(write.url).searchParams.get("tenant_id"), "eq.t1");
});

Deno.test("an unknown voice changes nothing and names the voices", async () => {
  const fixture = executorClient([], 200, { isManagerRole: true });

  const result = await executeChangeCarmenVoice(
    { voice: "אילת" },
    fixture.context,
  );

  assertEquals(result.error, 'אין קול בשם "אילת"');
  assertEquals(result.available_voices?.[3], "דלית – טבעית וקלילה");
  assertEquals(fixture.calls, []);
});

Deno.test("only a manager may change the voice", async () => {
  const fixture = executorClient([]);

  const result = await executeChangeCarmenVoice(
    { voice: "דלית" },
    fixture.context,
  );

  assertEquals(typeof result.error, "string");
  assertEquals(fixture.calls, []);
});
