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
  "voiceNoteHints: Whisper names only with the system key, clean-up names as before",
  async () => {
    const read: Array<string> = [];
    // A shared line before its group's tenant is known: nothing read, terms only.
    assertEquals(await voiceNoteHints(fakeDb(read), undefined, true), {
      prompt: voiceNotePrompt([]),
      keyterms: VOICE_NOTE_TERMS,
      knownNames: [],
    });
    assertEquals(read, []);
    // Another org's fallback key could carry the prompt: terms only, clean-up keeps its names.
    const fallback = await voiceNoteHints(fakeDb(read), "t1", false);
    assertEquals(fallback.prompt, voiceNotePrompt([]));
    assertEquals(fallback.knownNames, ["כוכב המקלחונים", "פליקס"]);
    const hints = await voiceNoteHints(fakeDb(read), "t1", true);
    assert(hints.prompt.startsWith("כוכב המקלחונים, "));
    assertEquals(hints.knownNames, ["כוכב המקלחונים", "פליקס"]);
    // The terms, the team, then the active clients: Scribe takes only the first hundred.
    assertEquals(hints.keyterms, [
      ...VOICE_NOTE_TERMS,
      "פליקס",
      "כוכב המקלחונים",
    ]);
  },
);

Deno.test(
  "voiceNoteHints teaches the name of the org's own Claude",
  async () => {
    const filters: Array<string> = [];
    const db = {
      from: (table: string) => {
        const rows =
          table === "tenant_claude_routes"
            ? [{ wake_word: "זומי" }]
            : [{ name: "כוכב" }];
        const query: Record<string, unknown> = {
          eq: (column: string, value: unknown) => {
            filters.push(`${table}.${column}=${value}`);
            return query;
          },
          then: (done: (v: unknown) => unknown) =>
            Promise.resolve({ data: rows }).then(done),
        };
        query.select = query.limit = () => query;
        return query;
      },
    } as unknown as DbClient;

    const hints = await voiceNoteHints(db, "t1", true);

    assert(hints.prompt.startsWith("כוכב, זומי, "));
    // First, since the clean-up reads only the start of a long list.
    assertEquals(hints.knownNames[0], "זומי");
    assert(filters.includes("tenant_claude_routes.tenant_id=t1"));
  },
);
