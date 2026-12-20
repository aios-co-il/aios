import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import { recordShadowTranscript } from "./shadow-transcript.ts";

function fakeDb(rows: Array<Record<string, unknown>>): DbClient {
  return {
    from: (table: string) => ({
      insert: (row: Record<string, unknown>) => {
        rows.push({ table, ...row });
        return Promise.resolve({ error: null });
      },
    }),
  } as unknown as DbClient;
}

const input = (supabase: DbClient) => ({
  supabase,
  tenantId: "tenant-1",
  messageId: "MSG-1",
  audio: new Blob([new Uint8Array([1, 2, 3])]),
  filename: "voice.ogg",
  prompt: "כרמן, לילו",
  whisperText: "שלום",
  whisperMs: 900,
});

Deno.test(
  "recordShadowTranscript does nothing while the flag is off",
  async () => {
    Deno.env.delete("VOICE_TRANSCRIBE_SHADOW_MODEL");
    const rows: Array<Record<string, unknown>> = [];
    await recordShadowTranscript(input(fakeDb(rows)));
    assertEquals(rows, []);
  },
);

Deno.test(
  "recordShadowTranscript records both texts with the flag on",
  async () => {
    Deno.env.set("VOICE_TRANSCRIBE_SHADOW_MODEL", "gpt-4o-transcribe");
    const realFetch = globalThis.fetch;
    let sentModel = "";
    globalThis.fetch = (_url, init) => {
      sentModel = String((init?.body as FormData).get("model"));
      return Promise.resolve(Response.json({ text: " שלום לכם " }));
    };
    try {
      const rows: Array<Record<string, unknown>> = [];
      await recordShadowTranscript(input(fakeDb(rows)), () =>
        Promise.resolve("sk-test"),
      );
      assertEquals(sentModel, "gpt-4o-transcribe");
      assertEquals(rows.length, 1);
      assertEquals(rows[0].table, "voice_transcribe_shadow");
      assertEquals(rows[0].whisper_text, "שלום");
      assertEquals(rows[0].shadow_text, "שלום לכם");
      assertEquals(rows[0].shadow_error, null);
    } finally {
      globalThis.fetch = realFetch;
      Deno.env.delete("VOICE_TRANSCRIBE_SHADOW_MODEL");
    }
  },
);
