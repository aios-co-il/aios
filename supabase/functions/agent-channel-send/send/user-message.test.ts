import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../../_shared/database.types.ts";
import { withRuntime } from "../../_shared/testing/served-handler.ts";
import { earlierSend } from "./user-message.ts";

Deno.test(
  "an invalid cached result refuses replay without redispatch",
  async () => {
    await withRuntime(
      {
        env: {
          SUPABASE_URL: "https://dispatch-test.supabase.co",
          SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
        },
        fetch: (input, init) => {
          const url = new URL(new Request(input, init).url);

          assertEquals(url.pathname, "/rest/v1/ai_conversation_messages");
          assertEquals(url.searchParams.get("tenant_id"), "eq.tenant");
          assertEquals(url.searchParams.get("idempotency_key"), "eq.key");

          return Promise.resolve(
            Response.json({ id: "message", metadata: { dispatch: "invalid" } }),
          );
        },
      },
      async () => {
        const sb = createClient<Database>(
          "https://dispatch-test.supabase.co",
          "test-service-key",
          { auth: { persistSession: false, autoRefreshToken: false } },
        );

        await assertRejects(
          () => earlierSend({ sb, tenantId: "tenant" }, "key"),
          Error,
          "Unable to replay stored dispatch result",
        );
      },
    );
  },
);
