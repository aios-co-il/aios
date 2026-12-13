/**
 * Characterization test for matching recordings to calendar events: seeded
 * recordings, tenants' users and tokens, Google answers and events, through
 * the exported matchers and enrichRecordingFromCalendar. Every DB chain
 * (tenant filters included), Google call, console line and result is hashed
 * into one digest pinned on the current file.
 */
import { assertEquals } from "jsr:@std/assert@1";
import { pick, rng } from "./testing/seeded.ts";
import {
  chooseCalendarRecordingMatch,
  enrichRecordingFromCalendar,
  isZoomCalendarEvent,
  matchClientFromCalendarTitle,
  normalizeCalendarMatchText,
} from "./calendar-recording-match.ts";
import {
  db,
  fakeAdmin,
  seedDb,
} from "./calendar-recording-match/char-db.test-fixture.ts";
import {
  fakeGoogleFetch,
  google,
  seedGoogle,
} from "./calendar-recording-match/char-google.test-fixture.ts";

const RUNS = Number(Deno.env.get("CALMATCH_RUNS") ?? 4000);
const DIGEST =
  "af496d33120727edcc4bcd53988cd7e3ca6adfb2214905eb3eb7a7e16ba73c54";
const NOW = Date.parse("2026-12-12T10:00:00Z");
const ENV_KEYS = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"];

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function seededRecording(r: () => number) {
  const start = NOW + (Math.floor(r() * 5) - 2) * 10 * 60_000;
  return {
    id: "rec1",
    tenant_id: pick(r, ["ten1", "ten2"]),
    meeting_id: pick(r, [null, "m-77"]),
    meeting_topic: pick(r, [null, "Zoom", "Google Meet call", "Teams sync"]),
    source: pick(r, [null, "zoom", "google_meet", "manual"]),
    start_time: pick(r, [
      new Date(start).toISOString(),
      new Date(start).toISOString(),
      new Date(start).toISOString(),
      new Date(start).toISOString(),
      null,
      "bad",
    ]),
    duration: pick(r, [null, 0, 30, 200]),
    host_email: pick(r, [null, "host@x.co"]),
    client_id: pick(r, [null, null, "c9"]),
    calendar_event_id: pick(r, [null, null, null, null, null, "old-event"]),
  };
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  db.log.length = 0;
  google.log.length = 0;
  const out: Array<string> = [];
  seedDb(r);
  seedGoogle(r, NOW);
  for (const k of ENV_KEYS) {
    if (r() < 0.85) {
      Deno.env.set(k, `${k}-v`);
    } else {
      Deno.env.delete(k);
    }
  }
  const rec = seededRecording(r);
  const events = Object.values(google.events).flat();
  const clients = [
    { id: "c1", name: "Acme Ltd" },
    { id: "c2", name: "אקסיטו" },
    { id: "c3", name: 'Acme בע"מ' },
  ];
  out.push(
    JSON.stringify(
      events.map((e) => [
        isZoomCalendarEvent(e),
        normalizeCalendarMatchText(String(e.summary ?? "")),
      ]),
    ),
  );
  out.push(
    JSON.stringify(
      events.map((e) =>
        matchClientFromCalendarTitle(String(e.summary ?? ""), clients),
      ),
    ),
  );
  out.push(JSON.stringify(chooseCalendarRecordingMatch(rec, events, clients)));
  const useContext = r() < 0.4;
  const result = await enrichRecordingFromCalendar(fakeAdmin, rec, {
    preferredUserId: pick(r, [undefined, null, "u2", "u9"]),
    context: useContext ? { events, clients } : undefined,
  });
  out.push(JSON.stringify(result), ...db.log, ...google.log);
  return await sha(JSON.stringify(out));
}

Deno.test(
  "calendar recording match: seeded worlds give the pinned digest",
  async () => {
    const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, Deno.env.get(k)]));
    const realFetch = globalThis.fetch;
    const RealDate = Date;
    const lines: Array<string> = [];
    const realConsole = {
      log: console.log,
      warn: console.warn,
      error: console.error,
    };
    class FixedDate extends RealDate {
      constructor(...args: Array<unknown>) {
        if (args.length === 0) {
          super(NOW);
        } else {
          super(...(args as [string]));
        }
      }
      static override now(): number {
        return NOW;
      }
    }
    globalThis.Date = FixedDate as DateConstructor;
    globalThis.fetch = fakeGoogleFetch as typeof fetch;
    for (const level of ["log", "warn", "error"] as const) {
      console[level] = (...a: Array<unknown>) =>
        lines.push(
          `${level} ${a.map((x) => (x instanceof Error ? `E:${x.message}` : JSON.stringify(x))).join(" ")}`,
        );
    }
    try {
      const all: Array<string> = [];
      const from = Number(Deno.env.get("CALMATCH_FROM") ?? 0);
      for (let i = from; i < RUNS; i++) {
        lines.length = 0;
        const h = await playRun(i * 7919 + 1);
        const run = await sha(h + JSON.stringify(lines));
        if (Deno.env.get("CHAR_DUMP")) {
          realConsole.log(`run ${i} ${run}`);
        }
        all.push(run);
      }
      assertEquals(await sha(all.join("")), DIGEST);
    } finally {
      globalThis.Date = RealDate;
      globalThis.fetch = realFetch;
      Object.assign(console, realConsole);
      for (const k of ENV_KEYS) {
        if (saved[k] === undefined) {
          Deno.env.delete(k);
        } else {
          Deno.env.set(k, saved[k] as string);
        }
      }
    }
  },
);
