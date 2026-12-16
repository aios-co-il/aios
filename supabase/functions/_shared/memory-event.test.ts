import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import {
  clientMemorySchema,
  campaignerMemorySchema,
  taskMemorySchema,
  chatMemorySchema,
  conversationMemorySchema,
  readMemoryMessages,
} from "./memory-event.ts";

Deno.test("memory events require a string identifier for every entity", () => {
  for (const schema of [
    clientMemorySchema,
    campaignerMemorySchema,
    taskMemorySchema,
    chatMemorySchema,
    conversationMemorySchema,
  ]) {
    assertThrows(() => schema.parse({ id: {} }));
  }
});

Deno.test(
  "conversation events reject object content without losing valid messages",
  () => {
    const c = conversationMemorySchema.parse({
      id: "c",
      messages: [
        { role: "user", content: "hello" },
        { role: "assistant", content: { bad: true } },
      ],
    });
    assertEquals(
      c.messages.map((m) => m?.content ?? null),
      ["hello", null],
    );
  },
);

Deno.test("memory fallbacks log rejected paths without payload values", () => {
  const calls: Array<unknown> = [];
  const warn = console.warn;
  console.warn = (...args: Array<unknown>) => {
    calls.push(args);
  };
  try {
    assertEquals(readMemoryMessages({ private: "private-marker" }), []);
    const parsed = campaignerMemorySchema.parse({
      id: "member",
      phone: { private: "private-marker" },
      role: 42,
      active: "private-marker",
    });
    assertEquals(
      [parsed.phone, parsed.role, parsed.active],
      [undefined, undefined, undefined],
    );
    assertEquals(calls.length, 4);
    assertEquals(JSON.stringify(calls).includes("private-marker"), false);
  } finally {
    console.warn = warn;
  }
});
