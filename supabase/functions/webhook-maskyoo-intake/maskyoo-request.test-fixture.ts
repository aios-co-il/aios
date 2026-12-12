/**
 * The request of one seeded Maskyoo call for the webhook-maskyoo-intake
 * characterization test: the tenant, phone and call fields under every name
 * Maskyoo uses, split between the query string and a JSON, form, multipart,
 * bare or broken body.
 */
import { pick } from "../_shared/testing/seeded.ts";

export const SUPABASE_URL = "https://this-project.supabase.co";
export const TENANT = "11111111-1111-4111-8111-111111111111";
export const OTHER = "22222222-2222-4222-8222-222222222222";
type Row = Record<string, unknown>;

const PHONES = [
  "050-123 4567",
  "+972 52 765 4321",
  "972541112222",
  "541112222",
  "12125550100",
  "abc",
  "",
];
const TENANT_IDS = [
  TENANT,
  TENANT,
  TENANT,
  TENANT,
  `${TENANT}?event=hangup`,
  OTHER,
  "",
];
const STATUSES = ["", "ANSWERED", "no answer", "נענתה", "busy"];

/** Every field of one call, each under one of the names Maskyoo uses. */
function params(rnd: () => number): Row {
  const p: Row = {};
  const tenant = pick(rnd, TENANT_IDS);
  p[pick(rnd, ["tenant_id", "tenantId", "tid"])] = tenant || undefined;
  p[pick(rnd, ["cli", "cli_unformatted", "caller", "phone", "callerid"])] =
    pick(rnd, PHONES);
  p[pick(rnd, ["description", "desc", "source"])] = pick(rnd, [
    undefined,
    "",
    "Google Ads",
  ]);
  p[pick(rnd, ["maskyoo", "maskyoo_number"])] = pick(rnd, [
    undefined,
    "",
    "03-7654321",
  ]);
  p[pick(rnd, ["private_field1", "contact_name", "name"])] = pick(rnd, [
    undefined,
    "",
    "Dana",
  ]);
  p[pick(rnd, ["call_status", "status"])] = pick(rnd, STATUSES);
  p[pick(rnd, ["call_duration", "duration"])] = pick(rnd, [undefined, "42"]);
  if (rnd() < 0.4) {
    p[pick(rnd, ["only_missed", "filter"])] = pick(rnd, [
      "true",
      "missed",
      "no",
    ]);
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
    (rnd() < 0.5 ? query : body)[k] = v;
  }
  const method = pick(rnd, ["POST", "POST", "POST", "GET", "OPTIONS"]);
  const url = `${SUPABASE_URL}/functions/v1/webhook-maskyoo-intake?${encode(method === "POST" ? query : p)}`;
  if (method !== "POST") {
    return new Request(url, { method });
  }
  const kind = pick(rnd, ["json", "form", "multipart", "text", "bare", "bad"]);
  if (kind === "multipart") {
    const form = new FormData();
    Object.entries(body).forEach(([k, v]) => form.append(k, `${v}`));
    return new Request(url, { method, body: form });
  }
  const text =
    kind === "json" || kind === "text"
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
  }[kind];
  return new Request(url, {
    method,
    headers: type ? { "content-type": type } : {},
    body: text,
  });
}
