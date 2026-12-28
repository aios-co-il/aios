import { assertEquals } from "jsr:@std/assert@1";
import type { Ctx } from "./store.ts";
import { speakAnswer } from "./voice-answer.ts";

const CTX: Ctx = { tenantId: "org-1", userId: "user-1", scope: "read" };
const TARGET = { integration_id: "line-1", chat_phone: "972500000001" };

/** Speaks one answer over a database that says whether the request was a voice note. */
async function speak(voiceNote: boolean, sendStatus = 200) {
  const lookups: Array<URL> = [];
  const notes: Array<Record<string, unknown>> = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = new URL(String(input), "https://db");
    if (url.pathname.endsWith("/tenant_claude_requests")) {
      lookups.push(url);
      return Promise.resolve(Response.json([{ voice_note: voiceNote }]));
    }
    notes.push(JSON.parse(String(init?.body)));
    return Promise.resolve(Response.json({}, { status: sendStatus }));
  };
  try {
    const spoken = await speakAnswer(CTX, "request-1", TARGET, "שלום");
    return { spoken, lookups, notes };
  } finally {
    globalThis.fetch = realFetch;
  }
}

Deno.test("a voice question is answered by voice in its own chat", async () => {
  const { spoken, lookups, notes } = await speak(true);
  assertEquals(spoken, true);
  assertEquals(lookups[0].searchParams.get("tenant_id"), "eq.org-1");
  assertEquals(lookups[0].searchParams.get("id"), "eq.request-1");
  assertEquals(notes, [
    {
      tenant_id: "org-1",
      integration_id: "line-1",
      to: "972500000001@c.us",
      text: "שלום",
    },
  ]);
});

Deno.test("a written question gets no voice note", async () => {
  const { spoken, notes } = await speak(false);
  assertEquals([spoken, notes.length], [false, 0]);
});

Deno.test(
  "a refused voice note is not reported as sent, and never throws",
  async () => {
    assertEquals((await speak(true, 429)).spoken, false);
  },
);
