import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import {
  APP,
  facebook,
  OUTSIDER,
  TENANT,
  tables,
  USER,
} from "./connect-world.test-fixture.ts";
import expected from "./connect.test-fixture.json" with { type: "json" };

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

let uuids = 0;

/** Every request one call makes, in order, with its answer. */
async function call(opts: Call) {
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
function callback(query: string) {
  return call({ method: "GET", query: `?action=oauth_callback&${query}` });
}

Deno.test({
  name: "facebook-auth sends the same requests and answers",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const time = new FakeTime(new Date("2026-11-25T10:00:00Z"));
    const randomUUID = crypto.randomUUID;
    Reflect.set(crypto, "randomUUID", () => `uuid-${++uuids}`);
    try {
      const result = {
        preflight: await call({ method: "OPTIONS" }),
        authUrl: await call({
          query: "?action=get_auth_url",
          body: {
            tenant_id: TENANT,
            redirect_uri: APP,
            user_id: "someone-else",
          },
        }),
        authUrlInBody: await call({
          body: { action: "get_auth_url", tenant_id: TENANT },
        }),
        authUrlNoTenant: await call({
          query: "?action=get_auth_url",
          body: {},
        }),
        authUrlNoApp: await call({
          query: "?action=get_auth_url",
          body: { tenant_id: TENANT },
          env: { FACEBOOK_APP_SECRET: null },
        }),
        callbackError: await callback(
          "error=denied&error_description=No%20way",
        ),
        callbackNoCode: await callback("state=x"),
        callbackBadState: await callback(`code=c&state=${TENANT}:missing`),
        callbackBadCode: await callback(`code=bad&state=${TENANT}:fresh`),
        callbackNoPerm: await callback(`code=noperm&state=${TENANT}:fresh`),
        callbackNew: await callback(`code=good&state=${TENANT}:fresh`),
        callbackExisting: await callback(`code=good&state=${TENANT}:again`),
        callbackNoApp: await call({
          method: "GET",
          query: `?action=oauth_callback&code=good&state=${TENANT}:fresh`,
          env: { FACEBOOK_APP_ID: null },
        }),
        legacyCallback: await call({
          query: "?action=callback",
          body: { code: "good", state: `${TENANT}:legacy` },
        }),
        legacyCallbackBadCode: await call({
          query: "?action=callback",
          body: { code: "bad", state: `${TENANT}:legacy`, redirect_uri: APP },
        }),
        legacyCallbackMissing: await call({
          query: "?action=callback",
          body: {},
        }),
        legacyCallbackBadState: await call({
          query: "?action=callback",
          body: { code: "c", state: `${TENANT}:missing` },
        }),
        pages: await call({
          query: "?action=get_pages",
          body: { integration_id: "int-1" },
        }),
        pagesMissing: await call({
          query: "?action=get_pages",
          body: { integration_id: "nope" },
        }),
        forms: await call({
          query: "?action=get_lead_forms",
          body: { integration_id: "int-1", page_id: "p2" },
        }),
        formsFail: await call({
          query: "?action=get_lead_forms",
          body: { integration_id: "int-1", page_id: "bad" },
        }),
        formsMissing: await call({
          query: "?action=get_lead_forms",
          body: { integration_id: "nope", page_id: "p1" },
        }),
        subscribeShared: await call({
          body: {
            action: "subscribe_page",
            integration_id: "int-shared",
            page_id: "p1",
          },
        }),
        subscribeQuery: await call({
          query: "?action=subscribe_page",
          body: { integration_id: "int-1", page_id: "p2" },
        }),
        subscribeNoToken: await call({
          body: {
            action: "subscribe_page",
            integration_id: "int-1",
            page_id: "p9",
          },
        }),
        subscribeMissing: await call({
          body: {
            action: "subscribe_page",
            integration_id: "nope",
            page_id: "p1",
          },
        }),
        invalid: await call({ query: "?action=nope", body: {} }),
        noAction: await call({ body: {} }),
        noAuth: await call({
          auth: null,
          query: "?action=get_pages",
          body: { integration_id: "int-1" },
        }),
        badToken: await call({
          auth: "forged",
          body: {
            action: "subscribe_page",
            integration_id: "int-1",
            page_id: "p1",
          },
        }),
        outsiderPages: await call({
          auth: "outsider-jwt",
          query: "?action=get_lead_forms",
          body: { integration_id: "int-1", page_id: "p1" },
        }),
        outsiderAuthUrl: await call({
          auth: "outsider-jwt",
          query: "?action=get_auth_url",
          body: { tenant_id: TENANT },
        }),
        outsiderLegacyState: await call({
          auth: "outsider-jwt",
          query: "?action=callback",
          body: { code: "good", state: `${TENANT}:legacy` },
        }),
        brokenBody: await call({ query: "?action=get_pages", rawBody: "{" }),
      };

      if (Deno.env.get("UPDATE_FIXTURE")) {
        await Deno.writeTextFile(
          new URL("./connect.test-fixture.json", import.meta.url),
          JSON.stringify(result, null, 2) + "\n",
        );
      }

      assertEquals(result, expected);
    } finally {
      Reflect.set(crypto, "randomUUID", randomUUID);
      time.restore();
    }
  },
});
