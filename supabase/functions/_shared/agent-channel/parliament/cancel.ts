import { withParliamentContext } from "../logic.ts";
import {
  completeSession,
  insertMessage,
  serviceClient,
  setConversationStatus,
} from "../store.ts";
import { loadRunningParliament } from "./running.ts";

export async function cancelParliament(conversationId: string): Promise<void> {
  const loaded = await loadRunningParliament(conversationId);
  if (!loaded.run) {
    await setConversationStatus(serviceClient(), conversationId, "idle");
    return;
  }
  const { sb, run, state } = loaded;
  await sb
    .from("agent_runs")
    .update({
      status: "cancelled",
      context: state
        ? withParliamentContext(run.context, { ...state, status: "cancelled" })
        : run.context,
      completed_at: new Date().toISOString(),
    })
    .eq("id", run.id);
  const { data: sessions } = await sb
    .from("agent_channel_sessions")
    .select("id")
    .eq("parliament_run_id", run.id)
    .in("status", ["running", "waiting"]);
  for (const s of sessions || []) {
    await completeSession(sb, s.id, "cancelled");
  }
  await setConversationStatus(sb, conversationId, "idle");
  await insertMessage(sb, {
    tenant_id: run.tenant_id,
    conversation_id: conversationId,
    role: "system",
    speaker: "carmen",
    channel: "parliament",
    content: "הפרלמנט נעצר.",
    event_type: "system",
    correlation_id: run.id,
  });
}
