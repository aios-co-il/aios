/**
 * Request bodies for the webhook-meta-leads characterization test: every
 * payload shape the webhook reads (Unified.to, Meta, Make.com, a single
 * lead, a wrapped lead) and the ones it refuses.
 */
import { pick } from "../_shared/testing/seeded.ts";

type Json = Record<string, unknown>;

const PHONES = ["050-1234567", "+972 50 123 4567", "(03) 765-4321", "", null];
const EMAILS = ["dana@acme.co.il", "DANA@ACME.CO.IL", "new@lead.com", ""];
const NAMES = ["Dana Cohen", "", undefined, "Acme Ltd"];

/** One lead as a form or Make.com sends it, under varying key names. */
function item(rnd: () => number): Json {
  const out: Json = {};
  const phoneKey = pick(rnd, ["phone", "Phone", "PHONE", "phone_number"]);
  const emailKey = pick(rnd, ["email", "Email", "EMAIL"]);
  out[phoneKey] = pick(rnd, PHONES);
  out[emailKey] = pick(rnd, EMAILS);
  for (const key of ["name", "full_name", "contact_name", "company_name"]) {
    if (rnd() < 0.4) {
      out[key] = pick(rnd, NAMES);
    }
  }
  for (const key of ["company", "business_name", "form_name", "form_id"]) {
    if (rnd() < 0.2) {
      out[key] = `${key}-1`;
    }
  }
  for (const key of ["campaign_name", "campaign_id", "ad_name", "ad_id"]) {
    if (rnd() < 0.3) {
      out[key] = pick(rnd, ["  Winter  ", "c-1", ""]);
    }
  }
  if (rnd() < 0.3) {
    out[pick(rnd, ["leadgen_id", "id"])] = "lg-1";
  }
  return out;
}

/** A Unified.to lead with lists of emails and phones. */
function unified(rnd: () => number): Json {
  return {
    id: "u-1",
    name: pick(rnd, NAMES),
    emails: rnd() < 0.7 ? [{ email: pick(rnd, EMAILS) }] : [],
    telephones: rnd() < 0.7 ? [{ telephone: pick(rnd, PHONES) }] : "not-a-list",
    company_name: pick(rnd, [undefined, "Acme"]),
    company: pick(rnd, [undefined, "Acme Co"]),
  };
}

/** Meta's own leadgen notification. */
function meta(rnd: () => number): Json {
  return {
    entry: [
      {
        changes: [
          {
            field: pick(rnd, ["leadgen", "feed"]),
            value: { leadgen_id: "lg-9", form_id: "f-1", ad_id: "ad-1" },
          },
          { field: "leadgen" },
        ],
      },
      {},
    ],
  };
}

/** The body text of one request: a payload shape, or something refused. */
export function payload(rnd: () => number): string {
  const n = 1 + Math.floor(rnd() * 3);
  /** n leads. */
  function items() {
    return Array.from({ length: n }, () => item(rnd));
  }
  const shapes: Array<() => unknown> = [
    items,
    () => unified(rnd),
    () => meta(rnd),
    () => ({ data: items() }),
    () => item(rnd),
    () => item(rnd),
    () => ({ lead: item(rnd) }),
    () => ({ other: 1 }),
    () => [],
    () => [null],
  ];
  if (rnd() < 0.04) {
    return "not-json";
  }
  return JSON.stringify(pick(rnd, shapes)());
}
