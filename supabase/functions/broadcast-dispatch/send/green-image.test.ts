import { FakeTime } from "jsr:@std/testing@1/time";
import { assertEquals } from "jsr:@std/assert@1";
import { stub } from "jsr:@std/testing@1/mock";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../../_shared/database.types.ts";
import { fakeSupabaseHttp } from "../../_shared/testing/fake-supabase-http.ts";
import { greenLine } from "./green-image.ts";

const id = "11111111-1111-4111-8111-111111111111";

Deno.test(
  "a missing broadcast line does not query integration credentials",
  async () => {
    using time = new FakeTime();
    void time;

    const http = fakeSupabaseHttp({ supabaseUrl: "https://db.invalid" });
    const db = createClient<Database>("https://db.invalid", "test", {
      auth: { persistSession: false },
      global: { fetch: http.fetch },
    });
    assertEquals(await greenLine(db, null), null);
    assertEquals(http.calls, []);
  },
);

Deno.test(
  "line lookup failures are recorded and malformed settings cannot become a send line",
  async () => {
    using time = new FakeTime();
    void time;

    const log = stub(console, "error", () => {});
    try {
      const failed = fakeSupabaseHttp({
        supabaseUrl: "https://db.invalid",
        failing: { tenant_integrations: "denied" },
      });
      const db = createClient<Database>("https://db.invalid", "test", {
        auth: { persistSession: false },
        global: { fetch: failed.fetch },
      });
      assertEquals(await greenLine(db, id), null);
      assertEquals(log.calls.length, 1);

      const malformed = fakeSupabaseHttp({
        supabaseUrl: "https://db.invalid",
        tables: {
          tenant_integrations: [
            { id, api_key: "key", settings: { instance_id: { bad: true } } },
          ],
        },
      });
      const other = createClient<Database>("https://db.invalid", "test", {
        auth: { persistSession: false },
        global: { fetch: malformed.fetch },
      });
      assertEquals(await greenLine(other, id), null);
    } finally {
      log.restore();
    }
  },
);

Deno.test(
  "numeric Green API line fields retain the existing string provider configuration",
  async () => {
    using time = new FakeTime();
    void time;

    const http = fakeSupabaseHttp({
      supabaseUrl: "https://db.invalid",
      tables: {
        tenant_integrations: [
          {
            id,
            api_key: "token",
            settings: { instance_id: 123, country_code: 972 },
          },
        ],
      },
    });
    const db = createClient<Database>("https://db.invalid", "test", {
      auth: { persistSession: false },
      global: { fetch: http.fetch },
    });

    const line = await greenLine(db, id);

    assertEquals(line, {
      instanceId: "123",
      apiToken: "token",
      countryCode: "972",
    });
  },
);
