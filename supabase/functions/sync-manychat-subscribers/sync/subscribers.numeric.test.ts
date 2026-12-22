import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { fakeSupabaseHttp } from "../../_shared/testing/fake-supabase-http.ts";
import { loadSubscribers } from "./subscribers.ts";

Deno.test(
  "numeric ManyChat phone and subscriber id reach the existing matching map as text",
  async () => {
    const http = fakeSupabaseHttp({
      supabaseUrl: "https://db.invalid",
      tables: {
        chat_messages: [
          {
            id: "message",
            tenant_id: "tenant",
            raw_provider_data: { subscriber: { id: 42 }, phone: 972501234567 },
          },
        ],
      },
    });
    const db = createClient("https://db.invalid", "test", {
      auth: { persistSession: false },
      global: { fetch: http.fetch },
    });

    const subscribers = await loadSubscribers(db, ["tenant"]);

    assertEquals(
      subscribers instanceof Map ? [...subscribers] : subscribers.status,
      [["0501234567", { phone: "972501234567", subscriberId: "42" }]],
    );
    assertEquals(
      http.calls[0]?.url.searchParams.get("tenant_id"),
      "in.(tenant)",
    );
  },
);
