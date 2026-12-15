import { describe, it } from "jsr:@std/testing@1/bdd";
import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  readWaNotifyTarget,
  readWaChatScope,
  type WaNotifyTarget,
} from "./whatsapp-origin.ts";
import { runAgentRequestSchema } from "./request/body.ts";

describe("WhatsApp targets", () => {
  it("readWaNotifyTarget keeps complete WhatsApp targets and drops malformed ones", () => {
    const target: WaNotifyTarget = {
      surface: "whatsapp",
      tenant_id: "t1",
      automation_id: null,
      connection_user_id: "u1",
      chat_id: "123@g.us",
      phone_number: null,
      is_group: true,
    };
    assertEquals(readWaNotifyTarget(target), target);
    assertEquals(
      readWaNotifyTarget({
        surface: "whatsapp",
        tenant_id: "t1",
        connection_user_id: "u1",
        chat_id: "123@g.us",
        is_group: true,
        delivery_hint: "kept",
      }),
      { ...target, delivery_hint: "kept" },
    );
    assertStrictEquals(readWaNotifyTarget(undefined), undefined);
    assertStrictEquals(readWaNotifyTarget(null), null);
    assertStrictEquals(
      readWaNotifyTarget({ ...target, surface: "email" }),
      null,
    );
    assertStrictEquals(readWaNotifyTarget({ ...target, chat_id: 5 }), null);
    assertStrictEquals(readWaNotifyTarget(["x"]), null);
  });

  it("a target from a line without an owner keeps its delivery", () => {
    const target: WaNotifyTarget = {
      surface: "whatsapp",
      tenant_id: "t1",
      automation_id: null,
      connection_user_id: null,
      chat_id: "972501234567@c.us",
      phone_number: null,
      is_group: false,
    };

    const body = runAgentRequestSchema.parse({ wa_notify: target });

    assertEquals(body.wa_notify, target);
  });

  it("a partial WhatsApp target keeps its chat scope while delivery is dropped", () => {
    const body = runAgentRequestSchema.parse({
      wa_notify: { surface: "whatsapp", chat_id: "972501234567@c.us" },
    });
    assertStrictEquals(body.wa_notify, null);
    assertEquals(body.wa_chat_scope, {
      chat_id: "972501234567@c.us",
      is_group: null,
    });
  });

  it("readWaChatScope marks WhatsApp requests without a usable chat id as unknown", () => {
    assertStrictEquals(readWaChatScope(undefined), null);
    assertStrictEquals(readWaChatScope(null), null);
    assertEquals(readWaChatScope({ surface: "whatsapp" }), {
      chat_id: null,
      is_group: null,
    });
    assertEquals(readWaChatScope({ chat_id: 972501234567, is_group: false }), {
      chat_id: "972501234567@c.us",
      is_group: false,
    });
    assertStrictEquals(
      runAgentRequestSchema.parse({}).wa_chat_scope,
      undefined,
    );
  });

  it("private scope keeps canonical phones, LIDs and formatted phone normalization", () => {
    for (const chat_id of ["972501234567@c.us", "+972 50-123-4567"]) {
      assertEquals(readWaChatScope({ chat_id, is_group: false }), {
        chat_id: "972501234567@c.us",
        is_group: false,
      });
    }
    assertEquals(
      readWaChatScope({ chat_id: "972501234567@lid", is_group: false }),
      {
        chat_id: "972501234567@lid",
        is_group: false,
      },
    );
    assertEquals(readWaChatScope({ chat_id: "group@g.us", is_group: true }), {
      chat_id: "group@g.us",
      is_group: true,
    });
  });

  it("invalid private origins retain an unknown scope instead of widening history", () => {
    for (const chat_id of ["abc", "abc@c.us", "123@c.us", ""]) {
      assertEquals(readWaChatScope({ chat_id, is_group: false }), {
        chat_id: null,
        is_group: false,
      });
    }
  });
});
