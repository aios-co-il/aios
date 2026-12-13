/** Seeded webhook bodies, payloads and options for the characterization test. */
import { pick, rng } from "../testing/seeded.ts";

type Row = Record<string, unknown>;

const QA = [
  "הגעה לראשון לציון?: כן • ניסיון במכירות?: לא",
  "budget: 5000\nphone: 0501112222",
  "   ",
  "no colon here",
];

const formLike = (r: () => number): unknown =>
  pick(r, [
    undefined,
    null,
    pick(r, QA),
    {
      budget: "5000",
      phone: "050",
      "שם מלא": "x",
      flag: true,
      n: 3,
      nested: { a: 1 },
      empty: "",
    },
    { fb_x: "1", city: " TLV " },
    ["array", "is", "ignored"],
    {},
  ]);

const fieldData = (r: () => number): unknown =>
  pick(r, [
    undefined,
    "not-an-array",
    [
      { name: "budget", values: ["5000"] },
      { name: "email", values: ["a@b.c"] },
      { name: "city", value: "Haifa" },
      { name: "", values: ["x"] },
      { name: "q", values: [] },
      null,
    ],
  ]);

/** One seeded body: the outer webhook request. */
export function seededBody(r: () => number): Row {
  const body: Row = {};
  for (const key of ["form_data", "answers", "questions_and_answers"]) {
    if (r() < 0.25) {
      body[key] = formLike(r);
    }
  }
  if (r() < 0.3) {
    body.field_data = fieldData(r);
  }
  if (r() < 0.2) {
    body.extra = pick(r, ["x", 1, null]);
  }
  return body;
}

/** One seeded payload: the lead fields the automation sees. */
export function seededPayload(r: () => number): Row {
  const p: Row = {};
  const maybe = (key: string, values: Array<unknown>) => {
    if (r() < 0.45) {
      p[key] = pick(r, values);
    }
  };
  for (const key of ["form_data", "answers", "questions_and_answers"]) {
    if (r() < 0.15) {
      p[key] = formLike(r);
    }
  }
  if (r() < 0.2) {
    p.field_data = fieldData(r);
  }
  maybe("client_id", ["c-1", "c-2", "", 7, null]);
  maybe("client_phone", ["0501234567", " ", null]);
  maybe("recipient_phone", ["+972-50-123-4567", "1234567"]);
  maybe("client_name", ["Acme", ""]);
  maybe("recipient_name", ["Beta"]);
  maybe("client_email", ["c@x.io"]);
  maybe("recipient_email", ["r@x.io", " "]);
  maybe("lead_name", ["Moshe", " ", null]);
  maybe("contact_name", [" moshe ", "Dana"]);
  maybe("full_name", ["Full Name"]);
  maybe("name", ["N"]);
  maybe("lead_phone", ["0529998888", ""]);
  maybe("phone", ["+972-52-999-8888", 529998888]);
  maybe("phone_number", ["0541234567"]);
  maybe("mobile", ["0551234567"]);
  maybe("lead_email", ["m@x.io", ""]);
  maybe("email", ["M@X.IO"]);
  maybe("email_address", ["e@x.io"]);
  maybe("external_id", ["ext-1", ""]);
  maybe("leadgen_id", ["lg-9"]);
  maybe("lead_id", [42]);
  maybe("id", ["id-7"]);
  maybe("form_id", ["f-1", ""]);
  maybe("facebook_form_id", ["fbf-2"]);
  maybe("lead_company", ["Co"]);
  maybe("company_name", ["Company"]);
  maybe("company", ["Comp"]);
  maybe("source", ["make", " "]);
  maybe("budget", ["5000", 12, true]);
  maybe("fb_ad", ["ad"]);
  return p;
}

/** The options one processAutomationOnlyLeadWebhook call gets. */
export function seededOptions(seed: number, triggerConfiguration: Row) {
  const r = rng(seed * 7 + 3);
  const options: Row = {
    tenantId: pick(r, ["t-1", "t-2"]),
    automationId: pick(r, ["a-1", "a-2"]),
    triggerConfiguration: triggerConfiguration ?? {},
    body: seededBody(r),
    payload: seededPayload(r),
  };
  if (r() < 0.5) {
    options.source = pick(r, ["make", "landing", undefined]);
  }
  if (r() < 0.5) {
    options.requireWebhookSecret = pick(r, [true, false]);
  }
  if (r() < 0.6) {
    options.suppliedSecret = pick(r, ["s3cret", "wrong", "", null]);
  }
  return options;
}

/** The arguments one resolveLeadAlertAutomation call gets. */
export function seededResolveArgs(seed: number) {
  const r = rng(seed * 13 + 5);
  return {
    tenantId: pick(r, ["t-1", "t-2"]),
    explicit: pick(r, [undefined, null, "", "a-1", "a-9"]),
    payloadClientId: pick(r, [undefined, "c-1", "c-2", "", 5]),
  };
}
