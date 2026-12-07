import { assertEquals } from "jsr:@std/assert@1";
import { keepMirroredMessage } from "./echo-keep.ts";

Deno.test("keepMirroredMessage", async (t) => {
  await t.step("keeps a message typed on a Green API phone", () => {
    const row = { provider: "green_api", typed: "outgoingMessageReceived" };
    assertEquals(keepMirroredMessage(row, "cto מה המצב"), true);
  });

  await t.step("drops the echo of our own API send", () => {
    const row = { provider: "green_api", typed: "outgoingAPIMessageReceived" };
    assertEquals(keepMirroredMessage(row, "cto מה המצב"), false);
    assertEquals(
      keepMirroredMessage({ provider: "manus_wa", typed: null }, "hi"),
      false,
    );
  });

  await t.step("keeps a Carmen kickoff from Green API", () => {
    const row = { provider: "green_api", typed: null };
    assertEquals(keepMirroredMessage(row, "כרמן היי"), true);
  });
});
