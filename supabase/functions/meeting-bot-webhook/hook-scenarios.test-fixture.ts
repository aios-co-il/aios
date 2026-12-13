// Seeded Recall deliveries and worlds for the meeting-bot-webhook
// characterization test: events, signatures, sessions, ingest claims and the
// Recall bot answers the finalize run reads.
import { pick, rng } from "../_shared/testing/seeded.ts";
import { signature } from "./hook-signature.test-fixture.ts";
import {
  external,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export const NOW = Date.parse("2026-12-12T10:00:00Z");
export { SECRET } from "./hook-signature.test-fixture.ts";

const EVENTS = [
  "bot.joining_call",
  "bot.in_waiting_room",
  "bot.in_call_recording",
  "bot.in_call_not_recording",
  "bot.recording_permission_allowed",
  "bot.call_ended",
  "bot.fatal",
  "bot.done",
  "transcript.done",
  "recording.done",
  "bot.status_change",
  "",
];

export type Scenario = {
  request: Request;
  routes: Array<Route>;
  /** Whether the run sets the verification secret. */
  secret: boolean;
};

/** One seeded delivery and the world it meets. */
export async function scenario(seed: number): Promise<Scenario> {
  const r = rng(seed * 6151 + 11);
  const method = r() < 0.04 ? pick(r, ["OPTIONS", "GET"]) : "POST";
  const raw = r() < 0.04 ? "{broken" : JSON.stringify(payload(r, seed));
  const secret = r() < 0.35;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (secret) {
    Object.assign(headers, await signature(r, raw, seed));
  }
  const request = new Request("http://fn.test/meeting-bot-webhook", {
    method,
    headers,
    body: method === "POST" ? raw : undefined,
  });
  return { request, routes: world(r, seed), secret };
}

function payload(r: () => number, seed: number): Record<string, unknown> {
  const bot = r() < 0.1 ? {} : { id: "bot-" + seed };
  const inner =
    r() < 0.5 ? { sub_code: pick(r, ["kicked", "timeout", ""]) } : {};
  const data = r() < 0.05 ? undefined : { bot, data: inner };
  const event =
    r() < 0.5
      ? pick(r, ["bot.done", "transcript.done", "recording.done"])
      : pick(r, EVENTS);
  return { event, data };
}

function world(r: () => number, seed: number): Array<Route> {
  return [
    rest("GET", "meeting_bot_sessions", r() < 0.1 ? [] : [session(r, seed)]),
    rest(
      "PATCH",
      "meeting_bot_sessions",
      pick(r, [
        [{ id: "s-" + seed }],
        [{ id: "s-" + seed }],
        [],
        new Status(500, { message: "x" }),
      ]),
      (call) => new URL(call.url).searchParams.has("select"),
    ),
    rest("PATCH", "meeting_bot_sessions", pick(r, [[], new Status(500, {})])),
    external(
      "recall.ai/api/v1/bot/",
      pick(r, [
        {},
        { recordings: [] },
        new Status(500, { detail: "down" }),
        new Status(404, { detail: "gone" }),
      ]),
    ),
  ];
}

function session(r: () => number, seed: number): Record<string, unknown> {
  return {
    id: "s-" + seed,
    tenant_id: "t-" + (seed % 3),
    external_bot_id: r() < 0.95 ? "bot-" + seed : null,
    status: pick(r, [
      "scheduled",
      "joining",
      "in_meeting",
      "processing",
      "done",
    ]),
    status_detail: pick(r, [null, "ingesting", "ingest_error", "kicked"]),
    joined_at: r() < 0.5 ? null : "2026-12-12T09:00:00Z",
    ended_at: pick(r, [null, "2026-12-12T09:50:00Z", "2026-12-12T06:00:00Z"]),
    updated_at: "2026-12-12T09:55:00Z",
    platform: "zoom",
    meeting_topic: null,
    client_id: null,
    lead_id: null,
    agency_id: null,
    campaigner_ids: [],
    summary_scope: null,
    scheduled_start: null,
    created_by: null,
  };
}
