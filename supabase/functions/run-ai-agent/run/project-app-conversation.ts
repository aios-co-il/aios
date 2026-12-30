/**
 * The app conversation a project turn is kept in (aios#1624): the chat's own, or a new one when
 * the chat has none yet.
 */
import type { RunState } from "./state.ts";
import type { ProjectCaller } from "../project-routes/authorize.ts";
import { turnsBeforeMessage } from "./conversation-history.ts";

/**
 * The turn's app conversation id when it is the caller's own in this tenant, so a turn naming
 * another member's conversation cannot move that chat's project (focus.ts); null otherwise.
 */
export async function ownConversationId(
  run: RunState,
  caller: ProjectCaller,
): Promise<string | null> {
  if (caller.channel !== "app" || !caller.userId || !run.conversation_id) {
    return null;
  }
  const { data, error } = await run.supabase
    .from("ai_conversations")
    .select("id")
    .eq("id", run.conversation_id)
    .eq("user_id", caller.userId)
    .eq("tenant_id", run.resolvedTenantId)
    .maybeSingle();
  if (error) {
    console.error(`[project-routes] conversation owner: ${error.message}`);
    return null;
  }
  return data?.id ?? null;
}

/** The caller's app conversation this turn belongs to, opening one when the chat has none. */
export async function appConversation(
  run: RunState,
  caller: ProjectCaller,
): Promise<{
  id: string;
  history: ReturnType<typeof turnsBeforeMessage>;
} | null> {
  if (caller.channel !== "app" || !caller.userId) {
    return null;
  }
  if (run.conversation_id) {
    const { data, error } = await run.supabase
      .from("ai_conversations")
      .select("id, messages")
      .eq("id", run.conversation_id)
      .eq("user_id", caller.userId)
      .eq("tenant_id", run.resolvedTenantId)
      .maybeSingle();
    if (error) {
      throw new Error(`project turn conversation: ${error.message}`);
    }
    if (data) {
      run.input.emit?.({ type: "conversation_id", id: data.id });
      return {
        id: data.id,
        history: turnsBeforeMessage(run, data.messages),
      };
    }
  }

  const { data, error } = await run.supabase
    .from("ai_conversations")
    .insert({
      user_id: caller.userId,
      tenant_id: run.resolvedTenantId,
      title: String(run.command_text).slice(0, 60),
      messages: [],
    })
    .select("id")
    .single();
  if (error) {
    throw new Error(`project turn conversation: ${error.message}`);
  }
  run.input.emit?.({ type: "conversation_id", id: data.id });
  return { id: data.id, history: [] };
}
