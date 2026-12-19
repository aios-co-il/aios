import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { logChannelAction } from "./action-log.ts";

Deno.test(
  "action log failures use a readable message instead of logging malformed payloads",
  async () => {
    const client = createClient("https://database.test", "test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const logged: Array<Array<unknown>> = [];
    const originalError = console.error;
    Object.defineProperty(client, "from", {
      value() {
        throw { message: { private: "provider payload" } };
      },
    });
    console.error = (...args: Array<unknown>) => logged.push(args);

    try {
      await logChannelAction(client, {
        tenantId: "tenant-a",
        agentId: null,
        action: "test-action",
        details: {},
      });

      assertEquals(logged, [
        ["[agent-channel] action log failed", "Unknown error"],
      ]);
    } finally {
      console.error = originalError;
    }
  },
);
