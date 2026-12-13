// Seeded worlds for the send-signature-from-template characterization test:
// the caller, the request body, the template the caller's RLS shows, and the
// answers of every write, read and Resend call.
import { pick, rng } from "../_shared/testing/seeded.ts";
import { body } from "./template-send-body.test-fixture.ts";
import {
  external,
  rest,
  Status,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export type World = {
  request: Request;
  resendKey: boolean;
  routes: Array<Route>;
};

const TENANT = "11111111-1111-4111-8111-111111111111";

function template(rnd: () => number): Record<string, unknown> {
  return {
    id: "tpl-1",
    tenant_id: TENANT,
    client_id: pick(rnd, [null, "client-1", "client-2"]),
    lead_id: pick(rnd, [null, "lead-1"]),
    title: "Template",
    file_url: pick(rnd, ["https://files.test/t.pdf", null, null]),
    content: pick(rnd, ["<p>{firstName}</p>", null]),
    is_template: pick(rnd, [true, true, false]),
    document_fields: [{ id: "f1", type: "text", page: 1 }],
    status: pick(rnd, ["draft", "draft", "sent"]),
  };
}

/** Writes echo their row with an id, so the flow keeps going. */
function echo(fails: boolean): Route {
  return (call: Call) => {
    if (
      call.method === "POST" &&
      call.url.includes("/rest/v1/") &&
      !call.url.includes("/rpc/")
    ) {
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

export function world(seed: number): World {
  const rnd = rng(seed * 7919 + 1);
  const headers = new Headers({ "Content-Type": "application/json" });
  if (rnd() > 0.05) {
    headers.set("Authorization", "Bearer session");
  }
  const method = seed % 19 === 0 ? "OPTIONS" : "POST";
  const request = new Request("https://fn.test/send-signature-from-template", {
    method,
    headers,
    body: method === "POST" ? body(rnd) : undefined,
  });
  const user =
    rnd() < 0.06
      ? new Status(401, { msg: "bad jwt" })
      : { id: "user-1", aud: "authenticated" };
  const docs = rnd() < 0.06 ? [] : [template(rnd)];
  function seen(rows: Array<{ id: string }>): Array<{ id: string }> {
    return rnd() < 0.1 ? [] : rows;
  }
  return {
    request,
    resendKey: rnd() > 0.15,
    routes: [
      (call) => (call.url.includes("/auth/v1/user") ? user : undefined),
      rest("GET", "signature_documents", docs),
      rest("GET", "clients", seen([{ id: "client-1" }])),
      rest("GET", "leads", seen([{ id: "lead-1" }])),
      rest("GET", "signature_recipients", [
        {
          name: "Dana",
          email: "dana@example.com",
          sign_token: "tok-0",
          id: "row-0",
        },
      ]),
      rest(
        "GET",
        "profiles",
        pick(rnd, [[{ full_name: "Avi" }], [{ full_name: "" }], []]),
      ),
      rest(
        "GET",
        "tenant_settings",
        pick(rnd, [
          [],
          [{ settings: { signature_email: { from_name: "Acme" } } }],
        ]),
      ),
      external(
        "api.resend.com",
        rnd() < 0.15
          ? new Status(422, { message: "bad from" })
          : { id: "email-1" },
      ),
      echo(rnd() < 0.05),
    ],
  };
}
