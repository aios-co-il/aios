import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { databaseShareSource } from "./store.ts";

const recording = {
  meeting_topic: "פגישה",
  start_time: null,
  client_id: null,
  summary_short: "קצר",
  summary_md: "מלא",
  transcription: "דובר א: שלום",
};

/** Answers the recording read with `recording`, whatever the filters. */
function fakeDb(): DbClient {
  const chain = {
    select: () => chain,
    eq: () => chain,
    single: () => Promise.resolve({ data: recording, error: null }),
  };
  return { from: () => chain } as unknown as DbClient;
}

Deno.test(
  "the transcript shows only when the link was made with it",
  async () => {
    const source = databaseShareSource(fakeDb());
    const share = { tenantId: "t1", recordingId: "r1" };
    const off = await source.summary({ ...share, includeTranscript: false });
    const on = await source.summary({ ...share, includeTranscript: true });
    assertEquals(off.transcript, null);
    assertEquals(on.transcript, "דובר א: שלום");
    assertEquals("transcription" in on, false);
  },
);
