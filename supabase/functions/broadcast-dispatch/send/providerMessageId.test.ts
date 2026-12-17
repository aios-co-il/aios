import { assertEquals } from "jsr:@std/assert@1";
import { outcome } from "./edge-call.ts";

Deno.test(
  "successful send outcomes normalize numeric provider ids to stored text",
  () => {
    assertEquals(outcome({ ok: true, json: { id: 42 } }, "id"), {
      ok: true,
      messageId: "42",
    });
    assertEquals(outcome({ ok: true, json: { id: "m1" } }, "id"), {
      ok: true,
      messageId: "m1",
    });
  },
);
