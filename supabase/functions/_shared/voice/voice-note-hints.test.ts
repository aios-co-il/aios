import { assert, assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import {
  VOICE_NOTE_TERMS,
  voiceNoteHints,
  voiceNotePrompt,
} from "./voice-note-hints.ts";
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
    assert(prompt.length <= 360);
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

/** A client whose every query answers one row, recording the tables it read. */
function fakeDb(read: Array<string>): DbClient {
  const rows = { data: [{ name: "כוכב המקלחונים", full_name: "פליקס" }] };
  const query: Record<string, unknown> = {};
  for (const step of ["select", "eq", "limit"]) {
    query[step] = () => query;
  }
  query.then = (done: (v: unknown) => unknown) =>
    Promise.resolve(rows).then(done);
  return {
    from: (table: string) => {
      read.push(table);
      return query;
    },
  } as unknown as DbClient;
}

Deno.test(
  "voiceNoteHints sends names only with a certain tenant and the system key",
  async () => {
    const terms = { prompt: voiceNotePrompt([]), knownNames: [] };
    const read: Array<string> = [];
    // Another org's fallback key could carry them: no names, nothing read.
    assertEquals(await voiceNoteHints(fakeDb(read), "t1", false), terms);
    // A shared line before its group's tenant is known.
    assertEquals(await voiceNoteHints(fakeDb(read), undefined, true), terms);
    assertEquals(read, []);
    const hints = await voiceNoteHints(fakeDb(read), "t1", true);
    assert(hints.prompt.startsWith("כוכב המקלחונים, "));
    assertEquals(hints.knownNames, ["כוכב המקלחונים", "פליקס"]);
  },
);
