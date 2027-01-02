/**
 * The app chat of a member who connected their own Claude goes to that Claude first (AIOS ×
 * Claude): the message fires the member's routine (tenant_claude_app_fire), and its answer comes
 * back into this conversation through claude-byo-mcp's app_chat_reply. With no routine, a message
 * that names Carmen (asksForCarmen), or a failed fire, the turn goes on to the org's model keys as
 * before. Only the signed-in member's own routine in this org is used, so no message reaches
 * another member's or another org's Claude.
 */
import type { RunState } from "./state.ts";
import type { ProjectCaller } from "../project-routes/authorize.ts";
import {
  LEADING_ADDRESS,
  LEADING_GREETING,
  LEADING_VOICE_MARKER,
} from "../../_shared/project-routes/match.ts";
import {
  type HandOffEvent,
  ownClaudeSentLine,
  withoutSentLines,
} from "../../_shared/project-routes/hand-off-line.ts";
import {
  recentOwnThread,
  threadLines,
} from "../../_shared/claude-byo/own-thread.ts";
import { phoneDoneNote } from "../phone-turn/done-note.ts";
import { appConversation } from "./project-app-conversation.ts";
import { saveConversationTurn } from "./save-conversation-turn.ts";
import { replyKeyOf, type ConversationTurn } from "./conversation-history.ts";

/** How many earlier turns of the chat go with the message, since each fire opens a new session. */
const RECENT_TURNS = 6;
const TURN_CHARS = 800;

/** Fires the member's own Claude for an app chat turn; void leaves the turn to Carmen. */
export async function routeRunToOrgClaude(
  run: RunState,
  caller: ProjectCaller,
): Promise<Response | void> {
  const message = String(run.command_text ?? "").trim();
  if (caller.channel !== "app" || !message || asksForCarmen(message)) {
    return;
  }
  try {
    if (!(await hasOwnClaude(run, caller.userId))) {
      return;
    }
    const conversation = await appConversation(run, caller);
    if (!conversation) {
      return;
    }
    // Carmen answers in the chat this turn opened when the fire does not go out.
    run.conversation_id = conversation.id;
    const { data, error } = await run.supabase.rpc("tenant_claude_app_fire", {
      p_tenant_id: run.resolvedTenantId,
      p_user_id: caller.userId,
      p_conversation_id: conversation.id,
      p_message:
        (await withOwnThread(
          run,
          caller.userId,
          conversation.history,
          message,
        )) + phoneDoneNote(run),
    });
    const fired = Array.isArray(data) ? data[0] : null;
    if (error || !fired?.request_id) {
      console.warn(
        `[claude-byo] app fire did not go out; Carmen answers: ${error?.message ?? "no route"}`,
      );
      return;
    }
    console.log(`[claude-byo] app fire ${fired.request_id}`);
    const ack = ownClaudeSentLine(fired.label);
    await saveConversationTurn(run.supabase, {
      tenantId: run.resolvedTenantId,
      userId: caller.userId,
      conversationId: conversation.id,
      history: conversation.history,
      message,
      answer: ack,
      replyKey: replyKeyOf(run),
    });
    const handOff: HandOffEvent = {
      type: "handoff",
      label: fired.label,
      own: true,
    };
    run.input.emit?.(handOff);
    run.input.emit?.({ type: "token", content: ack });
    return new Response(
      JSON.stringify({
        success: true,
        output: ack,
        agent_name: run.agent.name,
        project: fired.label,
      }),
      {
        headers: {
          ...run.dependencies.corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (e) {
    console.error(
      "[claude-byo] app routing failed; Carmen answers:",
      e instanceof Error ? e.message : String(e),
    );
  }
}

/**
 * Whether the message opens with Carmen's own name ("כרמן, …", "היי מיני מי …"). Unlike
 * addressesCarmen, "לילו" does not count: in the app chat of a member who has their own Claude it
 * is only the wake word the Lilo app puts before each question of a call.
 */
function asksForCarmen(message: string): boolean {
  return LEADING_ADDRESS.test(
    message.replace(LEADING_VOICE_MARKER, "").replace(LEADING_GREETING, ""),
  );
}

/** Whether the member has an active routine of their own in this org. */
async function hasOwnClaude(run: RunState, userId: string): Promise<boolean> {
  const { data, error } = await run.supabase
    .from("tenant_claude_routes")
    .select("id, link:tenant_claude_links!inner(user_id)")
    .eq("tenant_id", run.resolvedTenantId)
    .eq("active", true)
    .eq("delivery", "routine_fire")
    .eq("link.user_id", userId)
    .limit(1);
  if (error) {
    throw new Error(`own Claude: ${error.message}`);
  }
  return (data ?? []).length > 0;
}

/** The message with what the member just said in every place, or with this chat's turns alone. */
async function withOwnThread(
  run: RunState,
  userId: string,
  history: ReadonlyArray<ConversationTurn>,
  message: string,
): Promise<string> {
  const thread = await recentOwnThread(run.supabase, {
    tenantId: run.resolvedTenantId,
    userId,
  });
  return thread.some((said) => said.surface !== "app")
    ? `מה שנאמר לאחרונה בכל המקומות, לרקע בלבד:\n${threadLines(thread)}\n\nההודעה החדשה:\n${message}`
    : withRecentTurns(history, message);
}

/** The message with the chat's last turns before it, each cut short. Pure. */
export function withRecentTurns(
  history: ReadonlyArray<ConversationTurn>,
  message: string,
): string {
  const recent = withoutSentLines(history)
    .slice(-RECENT_TURNS)
    .filter((turn) => turn.content);
  if (!recent.length) {
    return message;
  }
  const lines = recent.map(
    (turn) =>
      `${turn.role === "user" ? "משתמש" : "עוזר"}: ${turn.content.slice(0, TURN_CHARS)}`,
  );
  return `השיחה עד עכשיו:\n${lines.join("\n")}\n\nההודעה החדשה:\n${message}`;
}
