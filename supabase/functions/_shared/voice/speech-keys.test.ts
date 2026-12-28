import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import { orgSpeechKeys } from "./speech-keys.ts";

/** A database whose tenant_integrations read answers this, recording its filters. */
function fakeDb(answer: { data: unknown; error: unknown }) {
  const filters: Array<string> = [];
  const query: Record<string, unknown> = {
    eq: (column: string, value: unknown) => {
      filters.push(`${column}=${value}`);
      return query;
    },
    maybeSingle: () => Promise.resolve(answer),
  };
  query.select = query.order = query.limit = () => query;
  return { db: { from: () => query } as unknown as DbClient, filters };
}

Deno.test(
  "an org's keys are read only when it chose them, for itself",
  async () => {
    const settings = {
      openai_api_key: " sk-org ",
      elevenlabs_api_key: "",
      speech_keys: "org",
    };
    const chosen = fakeDb({ data: { settings }, error: null });
    assertEquals(await orgSpeechKeys(chosen.db, "t1"), {
      elevenLabs: null,
      openai: "sk-org",
    });
    assertEquals(chosen.filters, [
      "tenant_id=t1",
      "integration_type=llm",
      "is_active=true",
    ]);

    const connected = { settings: { ...settings, speech_keys: "aios" } };
    const aios = fakeDb({ data: connected, error: null });
    assertEquals(await orgSpeechKeys(aios.db, "t1"), null);
    const nothing = fakeDb({ data: null, error: null });
    assertEquals(await orgSpeechKeys(nothing.db, "t1"), null);
  },
);

Deno.test(
  "a failed read is an error, not a silent use of AIOS's keys",
  async () => {
    const { db } = fakeDb({ data: null, error: { message: "boom" } });
    await assertRejects(() => orgSpeechKeys(db, "t1"), Error, "boom");
  },
);
