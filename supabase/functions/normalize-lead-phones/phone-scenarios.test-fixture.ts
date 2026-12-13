// Seeded worlds for the normalize-lead-phones characterization test: a caller,
// a request body and a tenant's leads with phones in many shapes, plus the
// answers of the auth, read and update calls.
import { rng, pick } from "../_shared/testing/seeded.ts";
import {
  rest,
  Status,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const PREFIXES = [
  "",
  "",
  "0",
  "05",
  "+972",
  "+972 ",
  "00972",
  "972",
  "+",
  "00",
  "+1",
  "+44",
  "1",
  "44",
  "49",
  "43",
  "33",
  "39",
  "34",
  "31",
  "32",
  "41",
  "61",
  "81",
  "86",
  "91",
  "7",
  " 0",
  "+9720",
] as const;
const SEPARATORS = ["", "", "-", " ", "(", ")", ".", "/"] as const;

/** A phone value as a lead row may hold it. */
export function phone(rnd: () => number): unknown {
  const kind = rnd();
  if (kind < 0.04) {
    return pick(rnd, ["", "   ", "abc", "+", "00", "0", null, "--"]);
  }
  if (kind < 0.08) {
    return Math.floor(rnd() * 1e10);
  }
  let out: string = pick(rnd, PREFIXES);
  const length = 4 + Math.floor(rnd() * 11);
  for (let i = 0; i < length; i++) {
    if (rnd() < 0.15) {
      out += pick(rnd, SEPARATORS);
    }
    out += String(Math.floor(rnd() * 10));
  }
  return rnd() < 0.1 ? `  ${out} ` : out;
}

export type World = {
  method: string;
  auth: string | null;
  body: string;
  routes: Array<Route>;
};

function requestBody(rnd: () => number, tenant: string): string {
  const shape = rnd();
  if (shape < 0.05) {
    return "not json";
  }
  const body: Record<string, unknown> = {};
  if (shape > 0.12) {
    body.tenantId = tenant;
  }
  if (rnd() < 0.4) {
    body.limit = pick(rnd, [1, 5, 50, 2000, "10"]);
  }
  if (rnd() < 0.6) {
    body.dryRun = pick(rnd, [true, false, "yes", 0]);
  }
  return JSON.stringify(body);
}

export function world(seed: number): World {
  const rnd = rng(seed * 7919 + 1);
  const tenant = `11111111-1111-4111-8111-00000000000${seed % 5}`;
  const leads = Array.from({ length: Math.floor(rnd() * 32) }, (_, i) => ({
    id: `lead-${seed}-${i}`,
    phone: phone(rnd),
  }));
  const userAnswer =
    rnd() < 0.08
      ? new Status(401, { msg: "bad jwt" })
      : {
          id: `33333333-3333-4333-8333-00000000000${seed % 3}`,
          aud: "authenticated",
        };
  const access = rnd();
  const readFails = rnd() < 0.06;
  const failingId =
    leads.length && rnd() < 0.3
      ? leads[Math.floor(rnd() * leads.length)].id
      : "";
  return {
    method: seed % 13 === 0 ? "OPTIONS" : "POST",
    auth: rnd() < 0.06 ? null : "Bearer user-jwt",
    body: requestBody(rnd, tenant),
    routes: [
      (call) => (call.url.includes("/auth/v1/user") ? userAnswer : undefined),
      rest("GET", "tenant_users", access < 0.8 ? [{ user_id: "member" }] : []),
      rest("POST", "rpc/is_super_admin", access >= 0.8 && access < 0.9),
      rest(
        "GET",
        "leads",
        readFails
          ? new Status(500, { message: "read failed", code: "XX000" })
          : leads,
      ),
      rest("PATCH", "leads", (call) =>
        failingId && call.url.includes(`id=eq.${failingId}`)
          ? new Status(400, { message: "update failed", code: "23514" })
          : [],
      ),
    ],
  };
}
