import { FakeTime } from "jsr:@std/testing@1/time";
import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";

Deno.test(
  "invalid consumed Woo fields fail before writes or checkpoint",
  async (t) => {
    // Dispose SDK refresh intervals while keeping resource sanitizers enabled.
    const time = new FakeTime("2026-12-11T10:00:00Z");

    try {
      for (const sample of [
        { name: "status", order: { id: 1, status: { malformed: true } } },
        { name: "billing email", order: { id: 1, billing: { email: 7 } } },
        {
          name: "billing first name",
          order: { id: 1, billing: { first_name: 7 } },
        },
        {
          name: "billing last name",
          order: { id: 1, billing: { last_name: 7 } },
        },
        { name: "billing phone", order: { id: 1, billing: { phone: 7 } } },
        { name: "nonnumeric amount", order: { id: 1, discount_total: "bad" } },
        { name: "nonfinite amount", order: { id: 1, total: "Infinity" } },
        { name: "NaN amount", order: { id: 1, total_tax: "NaN" } },
        { name: "overflow amount", order: { id: 1, total: "1e999" } },
      ]) {
        await t.step(sample.name, async () => {
          const db = fakeSupabaseHttp({
            supabaseUrl: "https://db.invalid",
            tables: {
              social_media_wordpress_sites: [
                {
                  id: "site",
                  tenant_id: "tenant",
                  site_url: "https://shop.invalid",
                  is_active: true,
                  woocommerce_enabled: true,
                  woo_sync_enabled: true,
                  woocommerce_consumer_key: "key",
                  woocommerce_consumer_secret: "secret",
                },
              ],
            },
            other: (url) =>
              new Response(
                JSON.stringify(
                  url.pathname.endsWith("/orders") ? [sample.order] : [],
                ),
                { headers: { "Content-Type": "application/json" } },
              ),
          });

          await withRuntime(
            {
              env: {
                SUPABASE_URL: "https://db.invalid",
                SUPABASE_SERVICE_ROLE_KEY: "test",
              },
              fetch: db.fetch,
            },
            async () => {
              const handler = await servedHandler(
                new URL("./index.ts", import.meta.url),
              );
              const response = await handler(
                new Request("https://function.invalid", {
                  method: "POST",
                  body: JSON.stringify({
                    site_id: "site",
                    tenant_id: "tenant",
                  }),
                }),
              );

              assertEquals(response.status, 200);
              const result = await response.json();

              assertEquals(result.success, false);
              assert(
                !db.calls.some(
                  (call) =>
                    call.method !== "GET" &&
                    /\/woocommerce_orders$/.test(call.url.pathname),
                ),
              );
              assert(
                !db.calls.some(
                  (call) =>
                    call.method === "PATCH" &&
                    /\/social_media_wordpress_sites$/.test(call.url.pathname),
                ),
              );
              assert(
                db.calls.some(
                  (call) =>
                    call.method === "PATCH" &&
                    /\/woocommerce_sync_log$/.test(call.url.pathname),
                ),
              );
            },
          );
        });
      }
    } finally {
      time.restore();
    }
  },
);
