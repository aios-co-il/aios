import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { afterEach, beforeEach, describe, it } from "jsr:@std/testing@1/bdd";
import {
  createFakeDb,
  fakeClient,
} from "../meeting-bot/fake-db.test-fixture.ts";

// ai.ts reads the OpenAI key once, when it loads.
Deno.env.set("OPENAI_API_KEY", "sk-test");
const { runTranscriptionEngine } = await import("./run-engine.ts");

const AUDIO_URL = "https://media.test/meeting.mp3";
const input = {
  recording: { id: "rec-1", tenant_id: "t1", client_id: "c1" },
  audioUrl: AUDIO_URL,
  seconds: 800,
  reference: "[00:00] דנה: שלום\n[08:00] אבי: המחיר",
};

const admin = fakeClient(
  createFakeDb({
    clients: [
      { id: "c1", tenant_id: "t1", name: "לקוח שלנו", contact_name: null },
      { id: "c1", tenant_id: "t2", name: "ארגון אחר", contact_name: null },
    ],
    campaigners: [
      { tenant_id: "t1", active: true, full_name: "רון" },
      { tenant_id: "t2", active: true, full_name: "זר" },
    ],
  }),
);

describe("runTranscriptionEngine", () => {
  const realFetch = globalThis.fetch;
  let forms: Array<FormData>;

  /** Serves the audio, and answers engine requests in order. */
  function serve(answers: Array<Response>): void {
    globalThis.fetch = (url, init) => {
      if (String(url) === AUDIO_URL) {
        const range = new Headers(init?.headers).get("range") ?? "";
        const [first, last] = range
          .replace("bytes=", "")
          .split("-")
          .map(Number);
        return Promise.resolve(
          new Response(new Uint8Array(last - first + 1), {
            status: 206,
            headers: { "content-range": `${range}/1000` },
          }),
        );
      }
      forms.push(init?.body as FormData);
      return Promise.resolve(answers[forms.length - 1]);
    };
  }

  beforeEach(() => {
    forms = [];
    Deno.env.set("ELEVENLABS_API_KEY", "xi-test");
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    Deno.env.delete("ELEVENLABS_API_KEY");
  });

  it("asks Scribe for Hebrew with this org's names and names the speakers", async () => {
    serve([
      Response.json({
        words: [
          { text: "שלום", start: 0, end: 1, speaker_id: "speaker_0" },
          { text: "המחיר", start: 480, end: 3600, speaker_id: "speaker_1" },
        ],
      }),
    ]);

    const result = await runTranscriptionEngine(admin, "elevenlabs", input);

    assertEquals(forms[0].get("language_code"), "he");
    assertEquals(forms[0].get("source_url"), AUDIO_URL);
    assertEquals(forms[0].getAll("keyterms"), [
      "דנה",
      "אבי",
      "רון",
      "לקוח שלנו",
    ]);
    assertEquals(result.text, "[00:00] דנה: שלום\n[08:00] אבי: המחיר");
    assertEquals(result.costUsd, 0.25);
  });

  it("sends OpenAI the audio in parts and places the text on the reference", async () => {
    serve([Response.json({ text: "שלום" }), Response.json({ text: "המחיר" })]);

    const result = await runTranscriptionEngine(admin, "openai", input);

    assertEquals(forms.length, 2);
    assertEquals(forms[0].getAll("languages[]"), ["he"]);
    assertEquals(forms[0].has("language"), false);
    assertEquals((forms[0].get("file") as File).size, 500);
    assertEquals(result.text, "[00:00] דנה: שלום\n[08:00] אבי: המחיר");
  });

  it("throws when a part fails, so no partial transcript is saved", async () => {
    serve([
      Response.json({ text: "שלום" }),
      new Response("error", { status: 500 }),
    ]);

    await assertRejects(
      () => runTranscriptionEngine(admin, "openai", input),
      Error,
      "OpenAI transcription failed",
    );
  });

  it("throws on an empty transcript", async () => {
    serve([Response.json({ words: [] })]);

    await assertRejects(
      () => runTranscriptionEngine(admin, "elevenlabs", input),
      Error,
      "empty transcript",
    );
  });

  it("refuses a video for OpenAI with a reason the screen explains", async () => {
    globalThis.fetch = () =>
      Promise.resolve(
        new Response("", {
          status: 206,
          headers: {
            "content-type": "video/mp4",
            "content-range": "bytes 0-0/9",
          },
        }),
      );

    await assertRejects(
      () =>
        runTranscriptionEngine(admin, "openai", {
          ...input,
          audioUrl: "https://media.test/meeting.mp4",
        }),
      Error,
      "needs_mp3",
    );
  });
});
