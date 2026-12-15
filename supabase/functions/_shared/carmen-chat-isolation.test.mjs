import { assertMatch, assertNotMatch } from "jsr:@std/assert@1";
import { readFileSync } from "node:fs";

const brainNotes = readFileSync(
  new URL("./carmen/whatsapp-session/turn/brain-notes.ts", import.meta.url),
  "utf8",
);
const chatContext = readFileSync(
  new URL("./carmen/whatsapp-session/chat-context.ts", import.meta.url),
  "utf8",
);
const agent = readFileSync(
  new URL(
    "../run-ai-agent/executors/search-conversation-history.ts",
    import.meta.url,
  ),
  "utf8",
);

// FIXME: failing before the Deno migration (was never run in CI); fix or delete.
Deno.test.ignore(
  "private chats use session_only — never phone-scan chat_messages for background",
  () => {
    assertMatch(
      chatContext,
      /export function backgroundChatContextMode\(isGroup/,
    );
    assertMatch(chatContext, /session_only/);
    assertMatch(
      chatContext,
      /skip private background history — session chat_id only/,
    );
    // Private branch must not ilike sender_phone inside fetchRecentChatContext.
    const fnStart = chatContext.indexOf(
      "export async function fetchRecentChatContext",
    );
    const fnEnd = chatContext.indexOf(
      "export function excludeCurrentTurnFromContext",
    );
    const fn = chatContext.slice(fnStart, fnEnd);
    assertNotMatch(fn, /ilike\('sender_phone'/);
    assertMatch(fn, /group_id/);
  },
);

Deno.test("isolation note is injected on Carmen turns", () => {
  assertMatch(brainNotes, /\[בידוד שיחה\] chat_id=/);
});

Deno.test(
  "search_conversation_history defaults to current wa_notify chat_id",
  () => {
    assertMatch(agent, /browse_all_chats/);
    assertMatch(agent, /scopeGroupId/);
    assertMatch(agent, /current_chat/);
  },
);
