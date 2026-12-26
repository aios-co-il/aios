import { assertEquals } from "jsr:@std/assert@1";
import { hearVoiceNote } from "./hear-voice-note.ts";

const URL_OF_NOTE = "https://media.test/voice.ogg";

Deno.test("hearVoiceNote says why a note has no transcript", async () => {
  const noAudio = await hearVoiceNote(null, null);
  assertEquals(noAudio.status, "no_audio_url");

  // A line whose gateway was refused downloads nothing.
  const refusedLine = await hearVoiceNote(null, URL_OF_NOTE, {
    gateway: null,
    tenantId: "org-1",
  });
  assertEquals(refusedLine.status, "transcription_failed");

  const emptyAudio = await hearVoiceNote(new Blob([]), null);
  assertEquals(emptyAudio, {
    status: "empty_audio",
    source: "none",
    transcript: null,
    original: null,
  });
});
