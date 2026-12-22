/**
 * Characterization test for Carmen's calendar conference helpers: seeded tool
 * arguments, attendees, Google events, campaigners, Zoom settings and HTTP
 * replies, through every export. Each DB chain (tenant filters included),
 * request, env read and result is hashed into one digest pinned on the
 * current file.
 */
import { assertEquals } from "jsr:@std/assert@1";
import { pick, rng } from "./testing/seeded.ts";
import * as cc from "./calendar-conference.mjs";
import {
  campaignerRows,
  fakeFetch,
  fakeSupabase,
  reply,
  world,
  zoomRows,
} from "./calendar-conference/char-world.test-fixture.ts";
import {
  seededEvent,
  seededNamed,
} from "./calendar-conference/char-inputs.test-fixture.ts";
import { pureCalls, ta } from "./calendar-conference/char-pure.test-fixture.ts";

const RUNS = Number(Deno.env.get("CALCONF_RUNS") ?? 3000);
const FROM = Number(Deno.env.get("CALCONF_FROM") ?? 0);
const DIGEST =
  "a602d92850515627dd3885a5a8acaf0578e4738af2bb62e5d77aa26412b84d50";
const ENV_KEY = "CARMEN_CALENDAR_EMAIL";

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function carmenCall(r: () => number): Promise<unknown> {
  const env = pick(r, [null, null, "Env@X.co", "bad-env"]);
  if (env === null) {
    Deno.env.delete(ENV_KEY);
  } else {
    Deno.env.set(ENV_KEY, env);
  }
  world.rows = [campaignerRows(r), campaignerRows(r)];
  return await cc.resolveCarmenAttendeeEmail(
    pick(r, [fakeSupabase, fakeSupabase, null]),
    pick(r, ["ten1", "ten2", ""]),
    pick(r, [undefined, "", "Arg@X.co", "bad"]),
    pick(r, [undefined, "", "Carmen", "כרמן", "Lily", "50%_off\\x"]),
  );
}

async function zoomCalls(r: () => number): Promise<unknown> {
  world.rows = [zoomRows(r)];
  world.replies = [reply(r, pick(r, [{ access_token: "tok" }, {}]))];
  const token = await cc.fetchZoomAccessToken(
    fakeSupabase,
    pick(r, ["ten1", "ten2"]),
    fakeFetch,
  );
  world.replies = [
    reply(
      r,
      pick(r, [
        { join_url: "https://zoom.us/j/5", id: 5, start_url: "s" },
        { join_url: "https://zoom.us/j/6", id: 6 },
        { id: 7 },
      ]),
    ),
  ];
  const meeting = await cc.createZoomMeeting({
    accessToken: "tok",
    topic: pick(r, [undefined, "Kickoff"]),
    startDateTime: "2026-12-14T09:00:00",
    durationMinutes: pick(r, [undefined, 0, 45]),
    fetchImpl: fakeFetch,
  });
  return { token, meeting };
}

async function googleCalls(r: () => number): Promise<unknown> {
  world.replies = [reply(r, seededEvent(r)), reply(r, seededEvent(r))];
  const got = await cc.googleCalendarGetEvent(
    "tok",
    pick(r, ["e1", "a b"]),
    fakeFetch,
  );
  const patched = await cc.googleCalendarPatchEvent(
    "tok",
    "e1",
    { summary: "x" },
    pick(r, [undefined, { conference: true }]),
    fakeFetch,
  );
  return { got, patched };
}

function zoomFn(r: () => number) {
  const answer = pick(r, [
    { join_url: "https://zoom.us/j/9" },
    { configured: false, error: "not set" },
    { configured: true, error: "auth failed" },
    {},
    null,
  ]);
  return pick(r, [
    null,
    undefined,
    (existing: Record<string, unknown>) => {
      world.log.push(`zoomFn ${JSON.stringify(existing?.id ?? null)}`);
      return Promise.resolve(answer);
    },
  ]);
}

async function updateCall(r: () => number): Promise<unknown> {
  world.replies = [reply(r, seededEvent(r)), reply(r, seededEvent(r))];
  const extraEmails = pick(r, [[], ["a@x.co"], ["n1@x.co", "bad"]]);
  const input: Record<string, unknown> = {
    accessToken: "tok",
    eventId: pick(r, ["e1", "a b/c"]),
    conferenceType: pick(r, [
      "none",
      "zoom",
      "meet",
      "zoom",
      "meet",
      undefined,
    ]),
    extraNamed: pick(r, [undefined, [], seededNamed(r)]),
    fetchImpl: fakeFetch,
  };
  if (r() < 0.8) {
    input.extraEmails = extraEmails;
  }
  if (r() < 0.7) {
    input.fieldPatch = pick(r, [{}, { summary: "New" }, { description: "d" }]);
  }
  const fn = zoomFn(r);
  if (fn !== undefined) {
    input.createZoomMeetingFn = fn;
  }
  return await cc.updateExistingCalendarEvent(input as never);
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed * 7919 + 1);
  world.log = [];
  let uuid = 0;
  Object.defineProperty(crypto, "randomUUID", {
    value: () => `uuid-${seed}-${uuid++}`,
    configurable: true,
    writable: true,
  });
  const out = {
    pure: pureCalls(r),
    carmen: await ta(() => carmenCall(r)),
    zoom: await ta(() => zoomCalls(r)),
    google: await ta(() => googleCalls(r)),
    update: await ta(() => updateCall(r)),
    log: world.log,
  };
  return JSON.stringify(out);
}

Deno.test("calendar conference helpers keep their behaviour", async () => {
  const savedEnv = Deno.env.get(ENV_KEY);
  const savedUuid = Object.getOwnPropertyDescriptor(crypto, "randomUUID");
  const traces: Array<string> = [];
  try {
    for (let i = FROM; i < FROM + RUNS; i++) {
      const trace = await playRun(i);
      if (Deno.env.get("CHAR_DUMP")) {
        console.log(i, trace);
      }
      traces.push(await sha(trace));
    }
  } finally {
    if (savedEnv === undefined) {
      Deno.env.delete(ENV_KEY);
    } else {
      Deno.env.set(ENV_KEY, savedEnv);
    }
    if (savedUuid) {
      Object.defineProperty(crypto, "randomUUID", savedUuid);
    } else {
      Reflect.deleteProperty(crypto, "randomUUID");
    }
  }
  const digest = await sha(traces.join("\n"));
  if (FROM === 0 && Deno.env.get("CALCONF_RUNS") === undefined) {
    assertEquals(digest, DIGEST);
  } else {
    console.log("digest", digest);
  }
});
