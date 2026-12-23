import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { fakeSupabase } from "../_shared/testing/fake-supabase.ts";
import {
  conversationItem,
  isShareDue,
  shareConversation,
} from "./call-memory.ts";

const ID = "7e80607e-0000-4000-8000-000000000000";
const ENDED = "2026-12-23T14:10:00Z";
const TALK = {
  session_summary: "דיברו על אורי.",
  explicit_instructions: [],
  facts: [],
};

Deno.test(
  "a talk is a short item; what the user asked for keeps it longer",
  () => {
    assertEquals(conversationItem(ID, ENDED, TALK), {
      scope: "short",
      key: `talk.${ID}`,
      content: "שיחה באפליקציה, 23.12 16:10: דיברו על אורי.",
    });

    const item = conversationItem(ID, ENDED, {
      ...TALK,
      explicit_instructions: [{ instruction: "לקרוא לו אורי" }],
      facts: [{ fact: "אורי בעלים של סוכנות" }],
    });
    assertEquals(item.scope, "medium");
    assertEquals(
      item.content,
      "שיחה באפליקציה, 23.12 16:10: דיברו על אורי.\nביקש: לקרוא לו אורי\nנאמר: אורי בעלים של סוכנות",
    );
    // The shared memory's own rule for keys.
    assertEquals(/^[a-z0-9_./-]{1,64}$/.test(item.key), true);
  },
);

Deno.test(
  "the talk is written for the conversation's owner in its org",
  async () => {
    const writes: Array<Record<string, unknown>> = [];
    const db = fakeSupabase(
      {
        carmen_project_routes: [
          {
            id: "r",
            tenant_id: "t1",
            owner_user_id: "u1",
            active: true,
            purpose: "chat",
          },
        ],
      },
      { rpc: { team_memory_write: (args) => writes.push(args) } },
    );
    function share(userId: string) {
      return shareConversation(
        db as unknown as DbClient,
        { tenantId: "t1", userId },
        { id: ID, endedAt: ENDED },
        TALK,
      );
    }

    assertEquals(await share("u1"), "saved");
    assertEquals(await share("someone-else"), "no_projects");
    assertEquals(
      writes.map((w) => [w.p_tenant_id, w.p_user_id, w.p_key]),
      [["t1", "u1", `talk.${ID}`]],
    );
  },
);

Deno.test(
  "a talk is told when its item is missing or older than its last message",
  async () => {
    const route = {
      id: "r",
      tenant_id: "t1",
      owner_user_id: "u1",
      active: true,
      purpose: "chat",
    };
    function due(
      caller: string | null,
      updatedAt?: string,
      now = "2026-12-23T15:00:00Z",
    ) {
      const item = {
        tenant_id: "t1",
        user_id: "u1",
        key: `talk.${ID}`,
        updated_at: updatedAt,
      };
      const db = fakeSupabase({
        carmen_project_routes: [route],
        carmen_shared_memory: updatedAt ? [item] : [],
      });
      return isShareDue(
        db as unknown as DbClient,
        caller,
        { tenantId: "t1", userId: "u1" },
        { id: ID, endedAt: ENDED },
        new Date(now),
      );
    }

    assertEquals(await due("u1"), true);
    // The user came back to the talk after it was told.
    assertEquals(await due("u1", "2026-12-23T14:00:00Z"), true);
    assertEquals(await due("u1", "2026-12-23T14:11:00Z"), false);
    // Another member may analyze the talk, never write to its user's memory.
    assertEquals(await due("someone-else"), false);
    assertEquals(await due(null), false);
    assertEquals(await due("u1", undefined, "2026-12-25T15:00:00Z"), false);
  },
);
