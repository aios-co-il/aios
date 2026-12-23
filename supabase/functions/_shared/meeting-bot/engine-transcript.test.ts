import { assertEquals } from "jsr:@std/assert@1";
import { afterEach, beforeEach, describe, it } from "jsr:@std/testing@1/bdd";
import { transcribeMeetingWithEngine } from "./engine-transcript.ts";
import {
  createFakeDb,
  type FakeDb,
  fakeClient,
} from "./fake-db.test-fixture.ts";

const RECALL = "[00:00] דנה: שלום";

describe("transcribeMeetingWithEngine", () => {
  const realFetch = globalThis.fetch;
  let db: FakeDb;

  beforeEach(() => {
    Deno.env.set("ELEVENLABS_API_KEY", "xi-test");
    db = createFakeDb({
      clients: [],
      campaigners: [],
      recording_transcripts: [],
      zoom_recordings: [
        { id: "rec-1", tenant_id: "t1", transcription: RECALL },
      ],
    });
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    Deno.env.delete("ELEVENLABS_API_KEY");
  });

  function run(answer: Response): Promise<string | null> {
    globalThis.fetch = () => Promise.resolve(answer);
    return transcribeMeetingWithEngine(fakeClient(db), "elevenlabs", {
      recording: { id: "rec-1", tenant_id: "t1", client_id: null },
      audioUrl: "https://media.test/meeting.mp3",
      seconds: 60,
      recallTranscript: RECALL,
    });
  }

  it("replaces the transcript and keeps Recall's as the original", async () => {
    const text = await run(
      Response.json({
        words: [{ text: "שלום לך", start: 0, end: 2, speaker_id: "speaker_0" }],
      }),
    );

    assertEquals(text, "[00:00] דנה: שלום לך");
    assertEquals(db.tables.zoom_recordings[0].transcription, text);
    assertEquals(
      db.tables.recording_transcripts.map((row) => [
        row.engine,
        row.transcript,
      ]),
      [
        ["elevenlabs", text],
        ["original", RECALL],
      ],
    );
  });

  it("keeps Recall's transcript when the engine fails", async () => {
    const text = await run(new Response("no credit", { status: 402 }));

    assertEquals(text, null);
    assertEquals(db.tables.zoom_recordings[0].transcription, RECALL);
  });

  it("does not pay again when finalize runs twice", async () => {
    const words = [{ text: "חדש", start: 0, end: 1, speaker_id: "speaker_0" }];
    const first = await run(Response.json({ words }));
    db.tables.zoom_recordings[0].transcription = RECALL;

    const second = await run(
      new Response("must not be asked", { status: 500 }),
    );

    assertEquals(second, first);
    assertEquals(db.tables.zoom_recordings[0].transcription, first);
  });
});
