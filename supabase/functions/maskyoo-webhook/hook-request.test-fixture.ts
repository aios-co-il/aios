/**
 * The requests Maskyoo sends to maskyoo-webhook in its characterization
 * test: every name its template uses for the call, caller, dialled number
 * and status, the tenant_id it mangles with a second "?", and every body
 * encoding.
 */
import { pick } from "../_shared/testing/seeded.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
export const TENANT = "11111111-1111-4111-8111-111111111111";
type Row = Record<string, string | undefined>;

const PHONES = [
  "050-1234567",
  "+972501234567",
  "0527654321",
  "052-111-0000",
  "12",
  "",
];
const DIDS = ["0737654321", "0737654321", "03-7654321", "+972 3 765 4321", ""];
const STATUSES = [
  "ANSWER",
  "ANSWERED",
  "NO ANSWER",
  "NOANSWER",
  "BUSY",
  "RINGING",
  "FAILED",
  "other",
  undefined,
];

/** One of these keys, or none, set to the value. */
function oneOf(rnd: () => number, p: Row, keys: Array<string>, value: string) {
  if (rnd() < 0.85) {
    p[pick(rnd, keys)] = value;
  }
}

/** The call's fields, under the names Maskyoo uses. */
function params(rnd: () => number): Row {
  const p: Row = {};
  const tenant = pick(rnd, [TENANT, TENANT, TENANT, "nobody", ""]);
  p.tenant_id = rnd() < 0.15 ? `${tenant}?event=answer&x=%41` : tenant;
  if (rnd() < 0.8) {
    p.secret = pick(rnd, ["s3cret", "s3cret", "wrong", ""]);
  }
  oneOf(rnd, p, ["cdr_uniqueid", "call_uuid", "uniqueid", "uuid"], "call-1");
  oneOf(
    rnd,
    p,
    ["cdr_ani", "from", "cli_unformatted", "cli"],
    pick(rnd, PHONES),
  );
  oneOf(
    rnd,
    p,
    ["maskyoo_unformatted", "maskyoo", "cdr_ddi", "to"],
    pick(rnd, DIDS),
  );
  if (rnd() < 0.4) {
    p[pick(rnd, ["destination_unformatted", "destination"])] = "0541112222";
  }
  if (rnd() < 0.5) {
    const key = pick(rnd, ["name", "did_name", "cdr_did_name", "line_name"]);
    p[key] = pick(rnd, ["Main line", "Main line", ""]);
  }
  p[pick(rnd, ["call_status", "status"])] = pick(rnd, STATUSES);
  if (rnd() < 0.6) {
    p[pick(rnd, ["call_duration", "duration"])] = pick(rnd, ["42", "0", "x"]);
  }
  if (rnd() < 0.3) {
    p[pick(rnd, ["recording", "recording_url"])] = "https://rec.test/1.mp3";
  }
  if (rnd() < 0.3) {
    p.event = "hangup";
  }
  return Object.fromEntries(
    Object.entries(p).filter(([, v]) => v !== undefined),
  );
}

/** The fields as a URL-encoded string. */
function encode(p: Row): string {
  return Object.entries(p)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(`${v}`)}`)
    .join("&");
}

/** The request Maskyoo sends: some params in the URL, the rest in the body. */
export function request(rnd: () => number): Request {
  const p = params(rnd);
  const query: Row = {};
  const body: Row = {};
  for (const [k, v] of Object.entries(p)) {
    (k === "tenant_id" || rnd() < 0.5 ? query : body)[k] = v;
  }
  const method = pick(rnd, ["POST", "POST", "POST", "GET", "OPTIONS"]);
  const qs = encode(method === "POST" ? query : p).replace("%3F", "?");
  const url = `${SUPABASE_URL}/functions/v1/maskyoo-webhook?${qs}`;
  if (method !== "POST") {
    return new Request(url, { method });
  }
  const kind = pick(rnd, [
    "json",
    "form",
    "multipart",
    "text",
    "bare",
    "bad",
    "jsonform",
  ]);
  if (kind === "multipart") {
    const form = new FormData();
    Object.entries(body).forEach(([k, v]) => form.append(k, `${v}`));
    return new Request(url, { method, body: form });
  }
  const text =
    kind === "json" || kind === "text" || kind === "jsonform"
      ? JSON.stringify(body)
      : kind === "bad"
        ? "{not json"
        : encode(body);
  const type = {
    json: "application/json",
    form: "application/x-www-form-urlencoded",
    text: "text/plain",
    bare: "",
    bad: "application/json",
    jsonform: "application/x-www-form-urlencoded",
  }[kind];
  return new Request(url, {
    method,
    headers: type ? { "content-type": type } : {},
    body: text,
  });
}
