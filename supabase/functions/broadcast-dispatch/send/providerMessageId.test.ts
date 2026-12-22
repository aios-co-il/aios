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

Deno.test(
  "send outcomes never persist composite or boolean provider identifiers",
  () => {
    for (const id of [
      { nested: 1 },
      ["id"],
      true,
      false,
      null,
      undefined,
      "",
    ]) {
      assertEquals(outcome({ ok: true, json: { id } }, "id"), {
        ok: true,
        messageId: undefined,
      });
    }
  },
);

Deno.test(
  "send outcomes keep zero identifiers and tolerate absent identifiers",
  () => {
    assertEquals(outcome({ ok: true, json: { id: 0 } }, "id"), {
      ok: true,
      messageId: "0",
    });
    assertEquals(outcome({ ok: true, json: {} }, "id"), {
      ok: true,
      messageId: undefined,
    });
  },
);
