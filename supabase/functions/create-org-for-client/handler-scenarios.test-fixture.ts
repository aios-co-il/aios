// Seeded create-org-for-client requests, for handler.characterization.test.ts:
// callers (none, bad token, super admin, source owner, outsider), source org
// types, owner with/without account, slug clashes, every share list, Carmen
// and automation clones, and failures at each write.
import type { Route } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { orgRoutes } from "./handler-routes.test-fixture.ts";

export type Scenario = { request: Request; routes: Array<Route> };

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function body(rnd: () => number): Record<string, unknown> {
  function maybe<T>(value: T, p = 0.5): T | undefined {
    return rnd() < p ? value : undefined;
  }
  return {
    client_id: rnd() < 0.93 ? "C1" : undefined,
    template_id: maybe("TPL1", 0.3),
    share_llm: maybe(true, 0.4),
    clone_carmen: maybe(rnd() < 0.5, 0.6),
    copy_client_details: maybe(rnd() < 0.3, 0.6),
    share_integration_ids: maybe(["I1", "I2", "", 3], 0.6),
    share_social_page_ids: maybe(["P1", "P2"]),
    share_wordpress_site_ids: maybe(["W1"]),
    share_crm_table_ids: maybe(["T1", "T2"]),
    share_automation_ids: maybe(["A1", "A2"]),
  };
}

export function scenario(seed: number): Scenario {
  const rnd = seeded(seed);
  for (let i = 0; i < 5; i++) {
    rnd();
  }
  const auth = rnd();
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (auth > 0.05) {
    headers.authorization = auth < 0.1 ? "Bearer bad-token" : "Bearer user-jwt";
  }
  const request = new Request("http://edge.test/create-org-for-client", {
    method: "POST",
    headers,
    body: rnd() < 0.04 ? "{not json" : JSON.stringify(body(rnd)),
  });
  return { request, routes: orgRoutes(rnd) };
}
