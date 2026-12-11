/** Runs facebook-auth against the fake world and records every request. */
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import {
  facebook,
  OUTSIDER,
  tables,
  USER,
} from "./connect-world.test-fixture.ts";

const SUPABASE_URL = "https://fb-test.supabase.co";

const env: Record<string, string | null> = {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: "service",
  FACEBOOK_APP_ID: "app-id",
  FACEBOOK_APP_SECRET: "app-secret",
};

type Call = {
  method?: string;
  query?: string;
  body?: unknown;
  rawBody?: string;
  env?: Record<string, string | null>;
  /** The bearer token: the member by default, null for none. */
  auth?: string | null;
};

/** Every request one call makes, in order, with its answer. */
export async function call(opts: Call) {
  const http = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: structuredClone(tables),
    users: { "member-jwt": USER, "outsider-jwt": OUTSIDER },
    rpc: { is_super_admin: () => false },
    other: facebook,
  });
  const res = await withRuntime(
    { env: { ...env, ...opts.env }, fetch: http.fetch },
    async () => {
      const handle = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );
      const method = opts.method ?? "POST";
      return await handle(
        new Request(
          `${SUPABASE_URL}/functions/v1/facebook-auth${opts.query ?? ""}`,
          {
            method,
            headers:
              opts.auth === null
                ? {}
                : { Authorization: `Bearer ${opts.auth ?? "member-jwt"}` },
            body:
              method === "POST"
                ? (opts.rawBody ?? JSON.stringify(opts.body ?? {}))
                : undefined,
          },
        ),
      );
    },
  );
  const calls = http.calls.map((c) => ({
    method: c.method,
    url: `${c.url.hostname}${c.url.pathname}${c.url.search}`,
    body: c.body,
  }));
  return {
    status: res.status,
    location: res.headers.get("location"),
    type: res.headers.get("content-type"),
    body: await res.text(),
    calls,
  };
}

/** A browser redirect from Facebook to the central callback. */
export function callback(query: string) {
  return call({ method: "GET", query: `?action=oauth_callback&${query}` });
}
