// Seeded requests for the dispatch-meeting-bot characterization test: callers
// (service key, user JWT, none), meeting links, scopes, agencies and
// campaigners as the web app and Carmen send them.
import { pick } from "../_shared/testing/seeded.ts";

const URLS = [
  "https://zoom.us/j/123456789",
  "https://zoom.us/j/123456789",
  "https://meet.google.com/abc-defg-hij",
  " https://us02web.zoom.us/j/987?pwd=abc ",
  "https://meet.google.com/abc-defg-hij",
  "https://teams.microsoft.com/l/meetup-join/19%3a",
  "https://example.com/meeting",
  "",
  "   ",
  undefined,
];

/** One seeded request body. */
function body(r: () => number, seed: number): Record<string, unknown> {
  const out: Record<string, unknown> = {
    meeting_url: pick(r, URLS),
    client_id: pick(r, [undefined, undefined, `client-${seed}`]),
    lead_id: pick(r, [undefined, undefined, `lead-${seed}`]),
    agency_id: pick(r, [
      undefined,
      undefined,
      undefined,
      "agency-own",
      "agency-other",
    ]),
    campaigner_ids: pick(r, [
      undefined,
      [],
      ["camp-1"],
      ["camp-1", "camp-1", "", 7, "camp-2"],
      "camp-1",
    ]),
    summary_scope: pick(r, [
      undefined,
      "auto",
      "client",
      "lead",
      "campaigner",
      "agency",
      "bogus",
    ]),
    meeting_topic: pick(r, [undefined, "Kickoff", ""]),
    join_at: pick(r, [undefined, "2026-12-10T12:00:00Z"]),
    tenant_id: pick(r, [
      undefined,
      "tenant-a",
      "tenant-a",
      "tenant-a",
      "tenant-b",
    ]),
  };
  if (r() < 0.5) {
    out.created_by = pick(r, ["user-s", null]);
  }
  return out;
}

/** One seeded call of the function. */
export function request(r: () => number, seed: number): Request {
  if (r() < 0.04) {
    return new Request("http://fn.test/dispatch-meeting-bot", {
      method: "OPTIONS",
    });
  }
  const auth = pick(r, [
    "Bearer service-key",
    "Bearer user-jwt",
    "Bearer user-jwt",
    "bearer service-key",
    "Bearer service-key",
    "",
  ]);
  const raw = r() < 0.04 ? "{broken" : JSON.stringify(body(r, seed));
  return new Request("http://fn.test/dispatch-meeting-bot", {
    method: "POST",
    headers: auth ? { Authorization: auth } : {},
    body: raw,
  });
}
