import { assert, assertEquals } from "jsr:@std/assert@1";
import { VOICE_NOTE_TERMS, voiceNotePrompt } from "./voice-note-hints.ts";
import { cleanTranscriptPrompt } from "./clean-transcript-prompt.ts";

Deno.test("voiceNotePrompt puts client names first and the terms last", () => {
  assertEquals(
    voiceNotePrompt(["בינת הופמן", " ", "בינת הופמן", "Detailit"]),
    `בינת הופמן, Detailit, ${VOICE_NOTE_TERMS.join(", ")}`,
  );
});

Deno.test(
  "voiceNotePrompt drops the first names to stay short, never the terms",
  () => {
    const names = Array.from({ length: 80 }, (_, i) => `לקוח מספר ${i}`);
    const prompt = voiceNotePrompt(names);
    assert(prompt.length <= 440);
    assert(prompt.endsWith("לילו, כרמן"));
    assert(prompt.includes("לקוח מספר 79"));
    assert(!prompt.includes("לקוח מספר 0,"));
  },
);

Deno.test("cleanTranscriptPrompt lists the known names only when given", () => {
  assert(
    cleanTranscriptPrompt("שלום", ["כוכב המקלחונים"]).includes(
      "כוכב המקלחונים",
    ),
  );
  assert(!cleanTranscriptPrompt("שלום").includes("רשימת שמות"));
  assert(cleanTranscriptPrompt("שלום").endsWith("שלום"));
});
