import { assertEquals } from "jsr:@std/assert@1";
import { handleVoiceControl } from "./handler.ts";

Deno.test("a call without a signed-in user is refused", async () => {
  const res = await handleVoiceControl(
    new Request("http://x", {
      method: "POST",
      body: JSON.stringify({ session_id: "s", muted: true }),
    }),
  );
  assertEquals(res.status, 401);
});

Deno.test("preflight is answered", async () => {
  const res = await handleVoiceControl(
    new Request("http://x", { method: "OPTIONS" }),
  );
  assertEquals(res.status, 200);
});
