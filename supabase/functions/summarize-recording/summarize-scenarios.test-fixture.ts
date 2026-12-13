// Seeded requests and worlds for the summarize-recording characterization
// test: callers, tenants, recordings, summary targets and provider answers.
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  external,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
const TARGET = "44444444-4444-4444-8444-444444444444";
const RECORDING = "55555555-5555-4555-8555-555555555555";

export type Scenario = { request: Request; routes: Array<Route> };

/** One seeded call of the function and the world it meets. */
export function scenario(seed: number): Scenario {
  const r = rng(seed * 9973 + 41);
  const transcript = pick(r, [
    "",
    "  ",
    "דנה: שלום\nאבי: היי",
    "תמלול ארוך",
    "תמלול ארוך",
    "תמלול ארוך",
  ]);
  const body = {
    recording_id: pick(r, [null, RECORDING, RECORDING]),
    transcript,
    focus_points: pick(r, [
      undefined,
      [],
      ["key_quotes"],
      ["decisions", "pricing", "other"],
    ]),
    custom_focus: pick(r, [undefined, "", " ", "תקציב"]),
    target_type: pick(r, ["client", "lead", "campaigner", "agency", "x"]),
    target_id: pick(r, [TARGET, TARGET, TARGET, ""]),
    tenant_id: pick(r, [TENANT, TENANT, TENANT, OTHER, 7]),
  };
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (r() < 0.9) {
    headers.Authorization = "Bearer user-jwt";
  }
  const method = r() < 0.06 ? "OPTIONS" : "POST";
  const request = new Request("http://fn.test/summarize-recording", {
    method,
    headers,
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
  return { request, routes: world(r, transcript) };
}

function world(r: () => number, transcript: string): Array<Route> {
  const user = r() < 0.9 ? { id: USER, email: "u@x.test" } : null;
  const member = r() < 0.9 ? [{ user_id: USER, tenant_id: TENANT }] : [];
  const recording = pick(r, [
    [],
    [
      {
        meeting_topic: pick(r, [null, "פגישת היכרות"]),
        start_time: pick(r, [null, "2026-12-10T12:00:00Z"]),
        duration: pick(r, [null, 45]),
        host_email: pick(r, [null, "host@x.test"]),
        transcription: pick(r, [null, transcript, "אחר"]),
      },
    ],
  ]);
  function named(key: string): unknown {
    return pick(r, [
      [],
      [{ [key]: "" }],
      [{ [key]: "Acme" }],
      [{ [key]: "Acme" }],
    ]);
  }
  return [
    external("/auth/v1/user", user ?? new Status(401, { msg: "bad jwt" })),
    rest("GET", "tenant_users", member),
    rest("GET", "zoom_recordings", recording),
    rest("GET", "clients", named("name")),
    rest("GET", "leads", named("company_name")),
    rest("GET", "campaigners", named("full_name")),
    rest("GET", "agencies", (call: { url: string }) =>
      call.url.includes("select=id")
        ? pick(r, [[], [{ id: "agency-1" }]])
        : named("name"),
    ),
    external(
      "api.openai.com",
      pick(r, [
        new Status(500, { error: "down" }),
        new Status(429, { error: "slow down" }),
        { choices: [{ message: { content: "## סיכום" } }], usage: {} },
      ]),
    ),
    external("/storage/v1/", { Key: "meeting-summaries/x.docx" }),
  ];
}
