// Seeded worlds for the send-signature-request characterization test: the
// caller, the request body, the document the caller's RLS shows, and the
// answers of every write, read and Resend call.
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  type Call,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";

function document(rnd: () => number): Record<string, unknown> {
  return {
    id: "doc-1",
    tenant_id: TENANT,
    client_id: pick(rnd, [null, "client-1", "client-2"]),
    lead_id: pick(rnd, [null, "lead-1"]),
    title: "Agreement",
    file_url: pick(rnd, ["https://files.test/t.pdf", null]),
    content: pick(rnd, ["<p>{firstName}</p>", null]),
    is_template: pick(rnd, [true, false, false]),
    document_fields: [{ id: "f1", type: "text", page: 1 }],
    status: pick(rnd, ["draft", "draft", "draft", "draft", "sent", "signed"]),
  };
}

function body(rnd: () => number): string {
  if (rnd() < 0.04) {
    return "not json";
  }
  return JSON.stringify({
    documentId: rnd() < 0.06 ? "" : "doc-1",
    baseUrl: pick(rnd, [undefined, "https://app.aios.co.il", "https://x.test"]),
    sendEmail: pick(rnd, [true, true, false, undefined]),
    recipient: pick(rnd, [
      undefined,
      { name: "Dana", email: "dana@example.com" },
      { name: " Avi ", email: " a@b.co ", phone: "050" },
    ]),
    contactDetails: pick(rnd, [
      undefined,
      { companyName: "Acme", firstName: "Dana", phone: "050-1234567" },
    ]),
    leadId: pick(rnd, [undefined, "lead-1"]),
    clientId: pick(rnd, [undefined, "client-1"]),
    logoUrl: pick(rnd, [undefined, null, "https://cdn.test/logo.png"]),
    emailSubject: pick(rnd, [undefined, null, "Sign {{company}}"]),
    emailBody: pick(rnd, [undefined, "Hi {{first_name}} {{phone}}"]),
    emailColors: pick(rnd, [undefined, null, { headerColor: "#123456" }]),
    fieldMap: pick(rnd, [undefined, null, { f1: "firstName" }]),
    fieldRequired: pick(rnd, [undefined, { f1: true }]),
  });
}

/** Writes echo their row with an id, so the flow keeps going. */
function echo(fails: boolean): Route {
  return (call: Call) => {
    const write = call.method === "POST" && !call.url.includes("/rpc/");
    if (write && call.url.includes("/rest/v1/")) {
      if (fails) {
        return new Status(400, { message: "insert failed", code: "23502" });
      }
      const rows = Array.isArray(call.body) ? call.body : [call.body];
      return rows.map((r, i) => ({
        id: `row-${i}`,
        sign_token: `tok-${i}`,
        ...(r as object),
      }));
    }
    return call.method === "PATCH" || call.url.includes("/rpc/")
      ? []
      : undefined;
  };
}

/** The seeded request and network for one run. */
export function world(seed: number) {
  const rnd = rng(seed * 7919 + 7);
  const headers = new Headers({ "Content-Type": "application/json" });
  if (rnd() > 0.05) {
    headers.set("Authorization", "Bearer session");
  }
  const method = seed % 19 === 0 ? "OPTIONS" : "POST";
  const request = new Request("https://fn.test/send-signature-request", {
    method,
    headers,
    body: method === "POST" ? body(rnd) : undefined,
  });
  const user =
    rnd() < 0.06
      ? new Status(401, { msg: "bad jwt" })
      : { id: "user-1", aud: "authenticated" };
  const docs = rnd() < 0.06 ? [] : [document(rnd)];
  function seen(rows: Array<{ id: string }>): Array<{ id: string }> {
    return rnd() < 0.1 ? [] : rows;
  }
  const recipients = [
    { name: "Dana", email: "dana@example.com", sign_token: "tok-0" },
    ...(rnd() < 0.4
      ? [{ name: "Avi", email: "a@b.co", sign_token: "tok-1" }]
      : []),
  ];
  const resendDown = rnd() < 0.1;
  const bounceSecond = rnd() < 0.5;
  return {
    request,
    resendKey: rnd() > 0.15,
    routes: [
      (call: Call) => (call.url.includes("/auth/v1/user") ? user : undefined),
      rest("GET", "signature_documents", docs),
      rest("GET", "clients", seen([{ id: "client-1" }])),
      rest("GET", "leads", seen([{ id: "lead-1" }])),
      rest("GET", "signature_recipients", recipients),
      rest("GET", "profiles", pick(rnd, [[{ full_name: "Avi" }], []])),
      rest(
        "GET",
        "tenant_settings",
        pick(rnd, [
          [],
          [{ settings: { signature_email: { from_name: "A" } } }],
        ]),
      ),
      (call: Call) => {
        if (!call.url.includes("api.resend.com")) {
          return undefined;
        }
        const to = JSON.stringify(call.body);
        return resendDown || (bounceSecond && to.includes("a@b.co"))
          ? new Status(422, { message: "bad from" })
          : { id: "e1" };
      },
      echo(rnd() < 0.05),
    ] as Array<Route>,
  };
}
