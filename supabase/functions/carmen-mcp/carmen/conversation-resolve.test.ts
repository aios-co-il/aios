import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { assertEquals } from "jsr:@std/assert@1";
import {
  ASK_CARMEN_CONVERSATION_STALE_MS,
  resolveAskCarmenConversation,
} from "./conversation-resolve.ts";

function mockSb(row: unknown) {
  return createClient("https://example.supabase.co", "k", {
    auth: { persistSession: false },
    global: {
      fetch: async () =>
        new Response(JSON.stringify(row === null ? [] : [row]), {
          headers: { "Content-Type": "application/json" },
        }),
    },
  });
}

Deno.test({
  name: "resolveAskCarmenConversation clears missing conversations",
  sanitizeResources: false,
  sanitizeOps: false,
  fn: async () => {
    const supabase = mockSb(null);
    const out = await resolveAskCarmenConversation(supabase, {
      tenantId: "t1",
      userId: "u1",
      conversationId: "gone",
      conversationHistory: [{ role: "user", content: "hi" }],
    });
    assertEquals(out.conversationId, null);
    assertEquals(out.conversationHistory, []);
    assertEquals(out.staleNote?.includes("fresh"), true);
  },
});

Deno.test({
  name: "resolveAskCarmenConversation drops stale threads",
  sanitizeResources: false,
  sanitizeOps: false,
  fn: async () => {
    const old = new Date(
      Date.now() - ASK_CARMEN_CONVERSATION_STALE_MS - 1000,
    ).toISOString();
    const supabase = mockSb({ id: "c1", updated_at: old });
    const out = await resolveAskCarmenConversation(supabase, {
      tenantId: "t1",
      userId: "u1",
      conversationId: "c1",
      conversationHistory: [],
    });
    assertEquals(out.conversationId, null);
    assertEquals(out.staleNote?.includes("30 days"), true);
  },
});
