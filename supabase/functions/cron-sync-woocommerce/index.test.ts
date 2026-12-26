import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

Deno.test(
  "cron reports site failures and preserves partial results",
  async (t) => {
    const time = new FakeTime("2026-12-23T10:00:00Z");

    try {
      for (const sample of [
        {
          name: "partial failure",
          status: 502,
          result: {
            success: false,
            sites_processed: 2,
            summaries: [
              { site_id: "good", orders_synced: 3 },
              { site_id: "bad", error: "Invalid amount" },
            ],
          },
        },
        {
          name: "successful sync",
          status: 200,
          result: {
            success: true,
            sites_processed: 1,
            summaries: [{ site_id: "good", orders_synced: 3 }],
          },
        },
        {
          name: "no sites at invocation",
          status: 200,
          result: { sites_processed: 0, message: "No WooCommerce sites found" },
        },
      ]) {
        await t.step(sample.name, async () => {
          const db = fakeSupabaseHttp({
            supabaseUrl: "https://db.invalid",
            tables: {
              social_media_wordpress_sites: [
                {
                  id: "good",
                  tenant_id: "tenant",
                  is_active: true,
                  woocommerce_enabled: true,
                  woo_sync_enabled: true,
                },
              ],
            },
          });

          /** Route only the invoked sync function to its recorded outcome. */
          function fetchSync(
            input: RequestInfo | URL,
            init?: RequestInit,
          ): Promise<Response> {
            const req = new Request(input, init);

            return req.url.endsWith("/functions/v1/sync-woocommerce-data")
              ? Promise.resolve(Response.json(sample.result))
              : db.fetch(input, init);
          }

          await withRuntime(
            {
              env: {
                SUPABASE_URL: "https://db.invalid",
                SUPABASE_SERVICE_ROLE_KEY: "test-key",
              },
              fetch: fetchSync,
            },
            async () => {
              const handler = await servedHandler(
                new URL("./index.ts", import.meta.url),
              );
              const response = await handler(
                new Request("https://cron.invalid", { method: "POST" }),
              );
              const body = await response.json();

              assertEquals(response.status, sample.status);
              assertEquals(body.success, sample.status === 200);
              assertEquals(body.result, sample.result);
              if (sample.status === 502) {
                assertEquals(body.error, "bad: Invalid amount");
              }
            },
          );
        });
      }
    } finally {
      time.restore();
    }
  },
);
