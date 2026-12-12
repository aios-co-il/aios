// Scenarios for handler.characterization.test.ts. The handler before the
// caller check read user.id outside the block that declared user, so every
// action ended in a ReferenceError; the scenarios ran once that way and once
// with a global `user`, which reached every action path. Both runs are kept.

import {
  AI,
  BODIES,
  FAILS,
  GH,
  ROWS,
  TENANT_ID,
  USER_ID,
} from "./characterization-data.test-fixture.ts";
import type { Scenario } from "./characterization-network.test-fixture.ts";

const ENV = {
  OPENAI_API_KEY: "oa-key",
  SUPABASE_URL: "http://sb.test",
  SUPABASE_SERVICE_ROLE_KEY: "svc-key",
  GITHUB_REPO: "acme/app",
};
const { GITHUB_REPO: _repo, ...NO_REPO } = ENV;
const { OPENAI_API_KEY: _key, ...NO_KEY } = ENV;
const USER = {
  s: 200,
  b: { id: USER_ID, aud: "authenticated", role: "authenticated" },
};
const GLOBAL = { id: USER_ID };
const BODY = { tenant_id: TENANT_ID, action: "check_permissions" };

/** Every scenario, in a fixed order. */
export function scenarios(): Array<Scenario> {
  const out: Array<Scenario> = [];
  const base = { env: ENV, data: ROWS.full };
  out.push({ ...base, method: "OPTIONS" });
  for (const globalUser of [undefined, GLOBAL]) {
    out.push({ ...base, env: NO_KEY, auth: "svc-key", body: BODY, globalUser });
    out.push({ ...base, auth: null, body: BODY, globalUser });
    out.push({ ...base, auth: "Bearer bad", body: BODY, globalUser });
    out.push({
      ...base,
      auth: "Bearer ut",
      user: USER,
      body: BODY,
      globalUser,
    });
    out.push({
      ...base,
      auth: "Bearer ut",
      user: USER,
      raw: "{bad",
      globalUser,
    });
    out.push({ ...base, auth: "Bearer svc-key", raw: "{bad", globalUser });
  }
  for (const globalUser of [undefined, GLOBAL]) {
    for (const auth of ["Bearer svc-key", "Bearer ut"]) {
      for (const body of BODIES) {
        const ais = globalUser ? Object.keys(AI) : ["approve"];
        for (const ai of ais) {
          for (const rows of Object.keys(ROWS)) {
            for (const fail of FAILS) {
              out.push({
                env: rows === "noRepo" ? NO_REPO : ENV,
                data: ROWS[rows],
                auth,
                user: USER,
                body,
                ai: AI[ai],
                gh: GH[
                  ai === "down" ? "missing" : ai === "plain" ? "badB64" : "ok"
                ],
                fail,
                globalUser,
              });
            }
          }
        }
      }
    }
  }
  return out;
}
