import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { RecallApiError } from "../_shared/recall.ts";
import type {
  CreateRecallBotOpts,
  RecallBotResponse,
} from "../_shared/recall.ts";
import { sendBot } from "./session.ts";

function fakeAdmin() {
  const updates: Array<Record<string, unknown>> = [];
  const admin = {
    from: () => ({
      update: (row: Record<string, unknown>) => {
        updates.push(row);
        return { eq: () => Promise.resolve({ error: null }) };
      },
    }),
  };
  return { admin: admin as unknown as SupabaseClient, updates };
}

Deno.test(
  "Recall picture rejection calls createBot twice then joins without the tile",
  async () => {
    const { admin, updates } = fakeAdmin();
    const calls: Array<CreateRecallBotOpts> = [];
    const createBotImpl = (
      opts: CreateRecallBotOpts,
    ): Promise<RecallBotResponse> => {
      calls.push(opts);
      if (calls.length === 1) {
        return Promise.reject(
          new RecallApiError(
            400,
            '{"automatic_video_output":["invalid jpeg"]}',
            "bad tile",
          ),
        );
      }
      return Promise.resolve({ id: "bot-retry" });
    };

    const botId = await sendBot(
      admin,
      "session-1",
      Promise.resolve("/9j/4AAQ"),
      {
        meeting_url: "https://zoom.us/j/1",
        bot_name: "כרמן · מתמלל ומסכם",
        join_at: null,
        tenantId: "tenant-1",
      },
      createBotImpl,
    );

    assertStrictEquals(botId, "bot-retry");
    assertEquals(calls.length, 2);
    assertEquals(calls[0]?.picture_jpeg_b64, "/9j/4AAQ");
    assertStrictEquals(calls[1]?.picture_jpeg_b64, null);
    assertEquals(updates[0]?.status, "joining");
  },
);
