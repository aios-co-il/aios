import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { ELEVENLABS_VOICES } from "../../_shared/carmen/voices/elevenlabs-voices.ts";
import { voiceNoteSpeaker } from "../../_shared/carmen/voices/voice-note-speaker.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { preparedSpeaker } from "./prepare.ts";

const OGG = new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0, 1]);
const TENANT = "11111111-1111-4111-8111-111111111111";
const AIOS_KEY = "aios-eleven-key";
const { id: VOICE, voiceId: VOICE_ID } = ELEVENLABS_VOICES[0];

/** A database whose LLM settings read answers this, recording that read's filters. */
function fakeDb(answer: { data: unknown; error: unknown }) {
  const filters: Array<string> = [];
  const db = {
    from: (table: string) => {
      const keysRead = table === "tenant_integrations";
      const rows = Promise.resolve({ data: [], error: null });
      const query: Record<string, unknown> = {
        eq: (column: string, value: unknown) => {
          if (keysRead) {
            filters.push(`${column}=${value}`);
          }
          return query;
        },
        maybeSingle: () => Promise.resolve(answer),
        then: rows.then.bind(rows),
      };
      query.select = query.order = query.limit = () => query;
      return query;
    },
  } as unknown as DbClient;
  return { db, filters };
}

/** Speaks for TENANT through the real voice-note speaker, recording each request it sends. */
async function speakFor(db: DbClient) {
  const requests: Array<string> = [];
  const realFetch = globalThis.fetch;
  const realKey = Deno.env.get("ELEVENLABS_API_KEY");
  Deno.env.set("ELEVENLABS_API_KEY", AIOS_KEY);
  globalThis.fetch = (input, init) => {
    const key = new Headers(init?.headers).get("xi-api-key");
    requests.push(`${new URL(String(input)).pathname} ${key}`);
    return Promise.resolve(new Response(OGG.slice().buffer));
  };
  try {
    const speak = preparedSpeaker(voiceNoteSpeaker(), () => db);
    const signal = new AbortController().signal;
    return { audio: await speak("שלום", signal, VOICE, TENANT), requests };
  } finally {
    globalThis.fetch = realFetch;
    if (realKey === undefined) {
      Deno.env.delete("ELEVENLABS_API_KEY");
    } else {
      Deno.env.set("ELEVENLABS_API_KEY", realKey);
    }
  }
}

Deno.test("preparedSpeaker around the real voice-note speaker", async (t) => {
  await t.step(
    "an org that chose no keys of its own speaks on AIOS's key",
    async () => {
      const { db } = fakeDb({
        data: { settings: { elevenlabs_api_key: "org-eleven-key" } },
        error: null,
      });
      assertEquals(await speakFor(db), {
        audio: OGG,
        requests: [`/v1/text-to-speech/${VOICE_ID} ${AIOS_KEY}`],
      });
    },
  );

  await t.step(
    "an org that chose its own keys speaks on them, read for that org only",
    async () => {
      const { db, filters } = fakeDb({
        data: {
          settings: {
            speech_keys: "org",
            elevenlabs_api_key: "org-eleven-key",
          },
        },
        error: null,
      });
      assertEquals(await speakFor(db), {
        audio: OGG,
        requests: [`/v1/text-to-speech/${VOICE_ID} org-eleven-key`],
      });
      assertEquals(filters.includes(`tenant_id=${TENANT}`), true);
    },
  );

  await t.step(
    "a failed keys read speaks nothing instead of using AIOS's key",
    async () => {
      const { db } = fakeDb({ data: null, error: { message: "boom" } });
      await assertRejects(() => speakFor(db), Error, "boom");
    },
  );
});
