// Characterization of _shared/meeting-summary-prompts.ts: every export run on
// seeded inputs (metadata shapes, transcripts with long lines and newlines,
// prompt parts), hashed into one digest pinned on the file before it was split.
import { assertEquals } from "jsr:@std/assert@1";
import * as prompts from "../meeting-summary-prompts.ts";
import { pick, rng } from "../testing/seeded.ts";

const RUNS = 400;
const DIGEST =
  "f3377f2234950c6f59c1de4d5391131924a25777c34d1ada87da9ac131faefb3";

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function metadata(r: () => number): unknown {
  if (r() < 0.1) {
    return pick(r, [null, "x", 5, []]);
  }
  const meta: Record<string, unknown> = {
    purpose: pick(r, ["meeting_summary", "meeting_summary", "other"]),
    target_type: pick(r, ["client", "lead", "campaigner", "agency", "x", ""]),
    recording_id: pick(r, ["rec-1", "  rec-2 ", "", undefined]),
    target_id: pick(r, ["c1", " ", "t2"]),
    tenant_id: pick(r, ["t1", "", "t1"]),
    target_name: pick(r, ["Acme", " Beta ", ""]),
  };
  for (const key of ["created_by", "client_id", "brief_source"]) {
    if (r() < 0.5) {
      meta[key] = pick(r, ["v", "", 0, 7]);
    }
  }
  meta.assign_client_from_summary = pick(r, [true, "true", false, undefined]);
  return meta;
}

function transcript(r: () => number): string {
  const size = pick(r, [50, 5_000, 15_000, 19_000, 40_000]);
  const lines: Array<string> = [];
  let length = 0;
  while (length < size) {
    const line =
      "דובר: " + "א".repeat(Math.floor(r() * pick(r, [80, 400, 16_000])));
    lines.push(line);
    length += line.length + 1;
  }
  return lines.join(r() < 0.1 ? "\r\n" : "\n");
}

/** Short lines that land on the chunk boundary exactly. */
function shortLines(r: () => number): string {
  const lines: Array<string> = [];
  for (let i = 0; i < 12; i++) {
    lines.push("x".repeat(Math.floor(r() * 12)));
  }
  return lines.join("\n");
}

async function trace(seed: number): Promise<string> {
  const r = rng(seed * 7919 + 23);
  const text = transcript(r);
  const max = pick(r, [undefined, 1_000, 14_000]);
  const calls: Array<string> = [];
  const source = await prompts.prepareDetailedSummarySource(
    text,
    (system, user, tokens) => {
      calls.push(
        `${system.length}|${user.slice(0, 40)}|${user.length}|${tokens}`,
      );
      return Promise.resolve(`notes ${calls.length}`);
    },
  );
  const info = pick(r, ["", "תאריך: 1.1", "Acme"]);
  const focus = pick(r, ["", "\nהתמקד בתקציב"]);
  return JSON.stringify([
    prompts.LONG_TRANSCRIPT_THRESHOLD,
    prompts.TRANSCRIPT_CHUNK_SIZE,
    prompts.MEETING_SUMMARY_SYSTEM_PROMPT,
    prompts.buildSummaryUserPrompt(source, info, focus),
    prompts.buildMeetingSummaryCursorTask(source.slice(0, 200), info, focus),
    prompts.meetingSummaryIdempotencyKey(`rec-${seed}`, r() < 0.5),
    prompts.meetingSummaryIdempotencyKey(`rec-${seed}`),
    prompts.meetingSummaryJobFromMetadata(metadata(r)),
    prompts.buildExtractionSystemPrompt(1 + (seed % 3), 3),
    prompts.splitTranscript(text, max).map((c) => c.length),
    prompts.splitTranscript(shortLines(r), 10).map((c) => c.length),
    calls,
    source.length,
  ]);
}

Deno.test("meeting-summary-prompts keeps its behaviour", async () => {
  const traces: Array<string> = [];
  for (let i = 0; i < RUNS; i++) {
    traces.push(await sha(await trace(i)));
  }
  assertEquals(await sha(traces.join("\n")), DIGEST);
});
