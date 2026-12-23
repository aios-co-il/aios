import { assertEquals } from "jsr:@std/assert@1";
import { afterEach, beforeEach, describe, it } from "jsr:@std/testing@1/bdd";
import {
  createFakeDb,
  type FakeDb,
  fakeClient,
} from "../_shared/meeting-bot/fake-db.test-fixture.ts";
import { respondWithEngine } from "./respond-engine.ts";

const recording = {
  id: "rec-1",
  tenant_id: "t1",
  source: "upload",
  meeting_id: "m1",
  client_id: null,
  audio_file_path: "t1/a.mp3",
  audio_file_paths: null,
  file_path: null,
  duration: 1,
  transcription: "[00:00] דנה: ישן" as string | null,
};

describe("respondWithEngine", () => {
  const realFetch = globalThis.fetch;
  let db: FakeDb;

  beforeEach(() => {
    Deno.env.set("ELEVENLABS_API_KEY", "xi-test");
    globalThis.fetch = () =>
      Promise.resolve(
        Response.json({
          words: [{ text: "חדש", start: 0, end: 1, speaker_id: "speaker_0" }],
        }),
      );
    db = createFakeDb({
      clients: [],
      campaigners: [],
      recording_transcripts: [],
      zoom_recordings: [{ ...recording }],
    });
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    Deno.env.delete("ELEVENLABS_API_KEY");
  });

  function transcripts() {
    return db.tables.recording_transcripts.map((row) => [
      row.engine,
      row.status ?? "completed",
      row.transcript,
    ]);
  }

  it("saves the result beside the transcript and leaves the recording as it is", async () => {
    const response = await respondWithEngine(
      recording,
      "elevenlabs",
      fakeClient(db),
    );

    assertEquals(response.status, 202);
    assertEquals(transcripts(), [
      ["original", "completed", "[00:00] דנה: ישן"],
      ["elevenlabs", "completed", "[00:00] דנה: חדש"],
    ]);
    assertEquals(
      db.tables.zoom_recordings[0].transcription,
      "[00:00] דנה: ישן",
    );
  });

  it("keeps the transcript of the meeting's other file as the original", async () => {
    db.tables.zoom_recordings = [
      { ...recording, id: "rec-2", tenant_id: "t2", transcription: "זר" },
      { ...recording, id: "rec-3", transcription: "[00:00] דנה: אחות" },
    ];

    await respondWithEngine(
      { ...recording, transcription: null },
      "elevenlabs",
      fakeClient(db),
    );

    assertEquals(transcripts()[0], [
      "original",
      "completed",
      "[00:00] דנה: אחות",
    ]);
  });

  it("does not call an engine's text the original", async () => {
    db.tables.recording_transcripts = [
      {
        tenant_id: "t1",
        recording_id: "rec-1",
        engine: "openai",
        status: "completed",
        transcript: recording.transcription,
      },
    ];

    await respondWithEngine(recording, "elevenlabs", fakeClient(db));

    assertEquals(
      transcripts().map(([engine]) => engine),
      ["openai", "elevenlabs"],
    );
  });

  it("answers 409 while the engine is running", async () => {
    // The fake ignores or(), so the running row leaves before the restart looks for it.
    const db409 = fakeClient(db);
    const running = {
      tenant_id: "t1",
      recording_id: "rec-1",
      engine: "elevenlabs",
      status: "processing",
    };
    db.tables.recording_transcripts = [running];
    db.afterQuery = (call) => {
      if (call.values?.engine === "elevenlabs") {
        db.tables.recording_transcripts = [];
      }
    };

    const response = await respondWithEngine(recording, "elevenlabs", db409);

    assertEquals(response.status, 409);
  });

  it("marks the run failed when the recording has no single audio file", async () => {
    await respondWithEngine(
      { ...recording, audio_file_paths: ["t1/a_mic_part1.webm"] },
      "elevenlabs",
      fakeClient(db),
    );

    assertEquals(db.tables.recording_transcripts[1].status, "failed");
    assertEquals(db.tables.recording_transcripts[1].error, "no_audio");
  });
});
