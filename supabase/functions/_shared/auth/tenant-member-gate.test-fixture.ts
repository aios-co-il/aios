/**
 * Runs a function that takes a tenant id from a signed-in caller through its
 * served handler, as a member, a super admin or a stranger to the tenant, and
 * returns the answer and every request it made.
 */

import { servedHandler, withRuntime } from "../testing/served-handler.ts";
import {
  fakeSupabaseHttp,
  type FakeSupabaseHttpOptions,
  type HttpCall,
} from "../testing/fake-supabase-http.ts";
import { withUserColumnGrants } from "../testing/user-column-grants.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
const SUPABASE_URL = "https://fake.supabase.co";

export type Caller = "member" | "superAdmin" | "stranger";

export type GatedRun = {
  status: number;
  body: unknown;
  calls: Array<HttpCall>;
};

/**
 * The handler's answer to `body` from this caller, with the requests it made.
 * `tables` seeds more rows the handler may read; `more` adds other RPCs,
 * failing reads and the answers of the APIs outside Supabase.
 */
export async function runGated(
  entry: URL,
  body: Record<string, unknown>,
  caller: Caller,
  tables: Record<string, Array<Record<string, unknown>>> = {},
  more: Pick<FakeSupabaseHttpOptions, "rpc" | "failing" | "other"> = {},
): Promise<GatedRun> {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { "user-token": USER },
    tables: {
      ...tables,
      tenant_users: [
        {
          tenant_id: caller === "member" ? TENANT : OTHER_TENANT,
          user_id: USER,
        },
      ],
    },
    rpc: { ...more.rpc, is_super_admin: () => caller === "superAdmin" },
    failing: more.failing,
    other: more.other ?? (() => new Response("not found", { status: 404 })),
  });
  const env = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    GOOGLE_API_KEY: "google-key",
  };
  return await withRuntime(
    { env, fetch: withUserColumnGrants(http.fetch) },
    async () => {
      const handler = await servedHandler(entry);
      const res = await handler(
        new Request("https://fn.local/", {
          method: "POST",
          headers: { Authorization: "Bearer user-token" },
          body: JSON.stringify(body),
        }),
      );
      return { status: res.status, body: await res.json(), calls: http.calls };
    },
  );
}

/** Whether any request wrote to the database or left Supabase. */
export function wroteOrCalledOut(calls: Array<HttpCall>): boolean {
  return calls.some(
    (c) =>
      !c.url.href.startsWith(SUPABASE_URL) ||
      (c.method !== "GET" && !c.url.pathname.startsWith("/rest/v1/rpc/")),
  );
}
