import { assertEquals } from "jsr:@std/assert@1";
import { afterEach, beforeEach, describe, it } from "jsr:@std/testing@1/bdd";
import {
  createFakeDb,
  type FakeDb,
  fakeClient,
} from "../_shared/meeting-bot/fake-db.test-fixture.ts";
import { respondWithSingleFile } from "./respond-single-file.ts";

const recording = {
  id: "rec-1",
  tenant_id: "t1",
  source: "manual",
  meeting_id: "manual_1",
  client_id: null,
  audio_file_path: null,
  audio_file_paths: null,
  file_path: "t1/upload.mp3",
  duration: null,
  transcription: null,
};

describe("respondWithSingleFile", () => {
  const realFetch = globalThis.fetch;
  let db: FakeDb;
  let form: FormData;

  beforeEach(() => {
    Deno.env.set("ELEVENLABS_API_KEY", "xi-test");
    globalThis.fetch = (_url, init) => {
      if (init?.body instanceof FormData) {
        form = init.body;
      }
      return Promise.resolve(
        Response.json({
          words: [
            { text: "שלום", start: 0, end: 1, speaker_id: "speaker_0" },
            { text: "דקל", start: 2, end: 3, speaker_id: "speaker_1" },
          ],
        }),
      );
    };
    db = createFakeDb({
      clients: [
        { tenant_id: "t1", status: "active", name: "לקוח", contact_name: null },
        { tenant_id: "t2", status: "active", name: "זר", contact_name: null },
      ],
      campaigners: [{ tenant_id: "t1", active: true, full_name: "דקל" }],
      zoom_recordings: [{ ...recording }],
    });
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    Deno.env.delete("ELEVENLABS_API_KEY");
  });

  it("transcribes an uploaded file with Scribe v3 and this org's names", async () => {
    const response = await respondWithSingleFile(
      fakeClient(db),
      "rec-1",
      recording,
    );

    assertEquals(form.get("model_id"), "scribe_v3");
    assertEquals(form.getAll("keyterms"), ["דקל", "לקוח"]);
    const text = "[00:00] דובר 1: שלום\n[00:02] דובר 2: דקל";
    assertEquals(await response.json(), { text });
    assertEquals(db.tables.zoom_recordings[0].transcription, text);
    assertEquals(
      db.tables.zoom_recordings[0].transcription_status,
      "completed",
    );
  });
});
