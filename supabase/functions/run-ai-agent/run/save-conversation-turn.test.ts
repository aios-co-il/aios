import { assertEquals } from "jsr:@std/assert@1";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { saveCarmenReply } from "../../_shared/carmen/background-reply.ts";
import type { ConversationTurn } from "./conversation-history.ts";
import { loadRunConversation } from "./load-run-conversation.ts";
import { persistRunCompletion } from "./persist-run-completion.ts";
import { appConversation } from "./project-app-conversation.ts";
import { saveConversationTurn } from "./save-conversation-turn.ts";
import type { RunState } from "./state.ts";

const REPLY_KEY = "reply-key-123";

function user(content: string): ConversationTurn {
  return { role: "user", content };
}

function assistant(content: string): ConversationTurn {
  return { role: "assistant", content };
}

/** One stored conversation, read and written as the real client does. */
function conversationDb(messages: Array<ConversationTurn>) {
  const conversation: Record<string, unknown> = {
    id: "conv-a",
    tenant_id: "tenant-a",
    messages,
  };
  const rows: Record<string, unknown> = {
    ai_conversations: conversation,
    ai_conversation_messages: { id: "row" },
  };
  const db = {
    from: (table: string) => {
      const result = {
        data: rows[table] ?? [],
        error: null,
      };
      const query: unknown = new Proxy(
        {},
        {
          get: (_target, method) => {
            if (method === "then") {
              return (done: (value: unknown) => unknown) => done(result);
            }
            return (values: Record<string, unknown>) => {
              if (table === "ai_conversations" && method === "update") {
                Object.assign(conversation, values);
              }
              return query;
            };
          },
        },
      );
      return query;
    },
  };
  return { db, conversation };
}

/** A web chat turn on Carmen's own brain, whose message the chat stored before the run. */
function webRun(db: unknown, message: string, replyKey?: string): RunState {
  return {
    command_text: message,
    conversation_id: "conv-a",
    resolvedTenantId: "tenant-a",
    callerUserId: "user-a",
    agent: { name: "לילו" },
    keptTurn: "spotify",
    toolLog: [],
    llm: { label: "test" },
    input: {
      emit: () => {},
      bodyJson: { reply_key: replyKey },
      surface: "internal_chat",
      request: { authKind: "user" },
    },
    supabase: db,
    dependencies: { corsHeaders: {}, saveConversationTurn },
  } as unknown as RunState;
}

/** Runs the turn and both of its saves; returns the stored roles and texts. */
async function savedAfterTurn(
  stored: Array<ConversationTurn>,
  message: string,
  answer: string,
  streamed = answer,
) {
  const { db, conversation } = conversationDb(stored);
  const run = webRun(db, message, REPLY_KEY);
  await loadRunConversation(run);
  run.finalOutput = answer;
  await persistRunCompletion(run);
  await saveCarmenReply(db as unknown as SupabaseClient, {
    conversationId: "conv-a",
    content: streamed,
    replyKey: REPLY_KEY,
  });
  return (conversation.messages as Array<ConversationTurn>).map(
    ({ role, content }) => ({ role, content }),
  );
}

Deno.test("a web chat turn is stored once", async (t) => {
  const earlier = [user("היי"), assistant("היי דוד")];

  await t.step("the message and the answer each appear once", async () => {
    assertEquals(
      await savedAfterTurn([...earlier, user("תעצרי")], "תעצרי", "עצרתי"),
      [...earlier, user("תעצרי"), assistant("עצרתי")],
    );
  });

  await t.step("words streamed before the answer do not add it", async () => {
    assertEquals(
      await savedAfterTurn([user("תעצרי")], "תעצרי", "עצרתי", "רגע. עצרתי"),
      [user("תעצרי"), assistant("עצרתי")],
    );
  });

  await t.step("the same text sent and answered twice is kept", async () => {
    const first = [user("תעצרי"), assistant("עצרתי")];
    assertEquals(
      await savedAfterTurn([...first, user("תעצרי")], "תעצרי", "עצרתי"),
      [...first, ...first],
    );
    assertEquals(
      await savedAfterTurn([user("תעצרי"), user("תעצרי")], "תעצרי", "עצרתי"),
      [user("תעצרי"), ...first],
    );
  });
});

Deno.test(
  "the model reads the message once, not in its history too",
  async () => {
    const stored = [user("היי"), assistant("היי דוד"), user("תעצרי")];
    const run = webRun(conversationDb(stored).db, "תעצרי", REPLY_KEY);
    await loadRunConversation(run);
    assertEquals(run.serverConversationHistory, stored.slice(0, 2));

    const caller = { channel: "app", userId: "user-a" } as Parameters<
      typeof appConversation
    >[1];
    assertEquals(
      (await appConversation(run, caller))?.history,
      stored.slice(0, 2),
    );
  },
);

Deno.test(
  "a caller that stores no message keeps its whole history",
  async () => {
    const stored = [user("תעצרי")];
    const run = webRun(conversationDb(stored).db, "תעצרי");
    await loadRunConversation(run);
    assertEquals(run.serverConversationHistory, stored);
  },
);

Deno.test("an answer that no run saved is still added", async () => {
  const { db, conversation } = conversationDb([user("תעצרי")]);
  await saveCarmenReply(db as unknown as SupabaseClient, {
    conversationId: "conv-a",
    content: "עצרתי",
    replyKey: REPLY_KEY,
  });
  assertEquals((conversation.messages as Array<unknown>).length, 2);
});

Deno.test(
  "a short answer equal to the end of an earlier one in the turn is kept",
  async () => {
    const stored = [user("לשלוח?"), assistant("בדקתי, כן")];
    const { db, conversation } = conversationDb(stored);
    await saveCarmenReply(db as unknown as SupabaseClient, {
      conversationId: "conv-a",
      content: "כן",
      replyKey: REPLY_KEY,
    });
    assertEquals(
      (conversation.messages as Array<ConversationTurn>).map((m) => m.content),
      ["לשלוח?", "בדקתי, כן", "כן"],
    );
  },
);
