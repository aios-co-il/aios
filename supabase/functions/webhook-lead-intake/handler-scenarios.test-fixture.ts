// Seeded webhook-lead-intake requests and the database each one meets, for
// handler.characterization.test.ts. Every branch of the handler is reachable:
// Wix and flat payloads, tenant by id/slug/agency, the lead-alert redirect,
// returning leads, insert errors, tags and the optional shared secret.
import type { Route } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { intakeRoutes } from "./handler-routes.test-fixture.ts";

export type Scenario = {
  secret: string | null;
  request: Request;
  routes: Array<Route>;
};

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function wixBody(rnd: () => number): Record<string, unknown> {
  const labels = ["שם מלא", "Company", "email", "טלפון", "הערות", "תקציב"];
  const more = ["תעשייה", "products", "campaign name", "גודל צוות", "name"];
  const values = ["Dana", "Acme", "a@b.co", "0501234567", "hi", "3000", ""];
  const submissions = [...labels, ...more]
    .filter(() => rnd() < 0.7)
    .map((label) => ({
      label,
      value: values[Math.floor(rnd() * values.length)],
    }));
  return {
    data: {
      submissions,
      contact:
        rnd() < 0.5
          ? { name: { first: "Ron", last: "Levi" }, email: "r@l.co" }
          : null,
      formName: rnd() < 0.5 ? "Contact" : undefined,
    },
  };
}

function flatBody(rnd: () => number): Record<string, unknown> {
  function pick<T>(xs: Array<T>): T {
    return xs[Math.floor(rnd() * xs.length)];
  }
  return {
    company_name: pick(["Acme", undefined, ""]),
    contact_name: pick(["Dana", undefined]),
    email: pick(["d@a.co", undefined]),
    phone: pick(["0501234567", "+972521112233", undefined]),
    source: pick(["FB", "google", undefined]),
    notes: pick(["call me", "  ", undefined]),
    monthly_budget: pick([5000, undefined]),
    products: pick(["SEO", undefined]),
    tag_name: pick([" VIP ", undefined, undefined]),
    manychat_subscriber_id: pick(["mc1", undefined]),
    client_id: pick(["C1", undefined, undefined]),
    crm_intake: pick([true, undefined]),
    client_phone: pick(["0509998887", undefined, undefined]),
    automation_id: pick(["A1", undefined, undefined, undefined]),
    campaign: pick(["Winter", undefined]),
    answers: pick([{ q1: "yes", q2: "", q3: null }, undefined]),
  };
}

function tenantFields(rnd: () => number): Record<string, unknown> {
  const r = rnd();
  if (r < 0.4) {
    return { tenant_id: "T1" };
  }
  if (r < 0.6) {
    return { tenant_slug: "acme" };
  }
  if (r < 0.85) {
    return { agency_id: "AG1" };
  }
  return {};
}

export function scenario(seed: number): Scenario {
  const rnd = seeded(seed);
  for (let i = 0; i < 5; i++) {
    rnd();
  }
  const kind = rnd();
  const body =
    kind < 0.3 ? wixBody(rnd) : kind < 0.95 ? flatBody(rnd) : undefined;
  const inBody = rnd() < 0.6;
  const tenant = tenantFields(rnd);
  const query = new URLSearchParams();
  if (!inBody) {
    for (const [k, v] of Object.entries(tenant)) {
      query.set(k, String(v));
    }
  }
  if (rnd() < 0.1) {
    query.set("automation_id", " A2 ");
  }
  const secret = rnd() < 0.15 ? "s3cret" : null;
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (secret && rnd() < 0.6) {
    headers["x-webhook-secret"] = rnd() < 0.8 ? secret : "bad";
  }
  const payload = body && inBody ? { ...body, ...tenant } : body;
  const request = new Request(`http://edge.test/webhook-lead-intake?${query}`, {
    method: "POST",
    headers,
    body: payload ? JSON.stringify(payload) : "{not json",
  });

  const routes = intakeRoutes(rnd);
  return { secret, request, routes };
}
