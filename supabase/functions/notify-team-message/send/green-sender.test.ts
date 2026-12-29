import { assertEquals } from "jsr:@std/assert@1";
import { greenSender } from "./green-sender.ts";

Deno.test("a team notice with the app's link has no preview card", async () => {
  const bodies: Array<unknown> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    bodies.push(await new Request(input, init).json());

    return Response.json({ idMessage: "m1" });
  };
  const text = "🔗 https://aios.co.il/t/acme/team-chat";
  const sender = greenSender({ instanceId: "11", apiToken: "tok" }, text);

  try {
    await sender.send("972501234567@c.us", "Dana");
  } finally {
    globalThis.fetch = realFetch;
  }

  assertEquals(sender.sent(), 1);
  assertEquals(bodies, [
    { chatId: "972501234567@c.us", message: text, linkPreview: false },
  ]);
});
