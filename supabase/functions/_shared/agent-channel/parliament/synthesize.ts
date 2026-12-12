import { aiChat } from "../../ai.ts";
import {
  buildSynthesisPrompt,
  livingSeats,
  type ParliamentState,
  withParliamentContext,
} from "../logic.ts";
import {
  completeSession,
  insertMessage,
  logChannelAction,
  serviceClient,
  setConversationStatus,
} from "../store.ts";

/** Writes Carmen's summary of the seats and closes the run. */
export async function synthesizeParliament(
  runId: string,
  tenantId: string,
  conversationId: string,
  state: ParliamentState,
  context: unknown,
): Promise<void> {
  const sb = serviceClient();
  await sb
    .from("agent_runs")
    .update({
      context: withParliamentContext(context, state),
      status: "running",
    })
    .eq("id", runId);
  const prompt = buildSynthesisPrompt(state);
  const synthesis = (await aiChat(prompt)) || fallbackSynthesis(state);
  await insertMessage(sb, {
    tenant_id: tenantId,
    conversation_id: conversationId,
    role: "assistant",
    speaker: "carmen",
    channel: "parliament",
    content: synthesis,
    event_type: "message",
    correlation_id: runId,
    metadata: { parliament: true, origin: "parliament" },
  });
  await setConversationStatus(sb, conversationId, "idle");
  await sb
    .from("agent_runs")
    .update({
      status: "completed",
      final_answer: synthesis,
      context: withParliamentContext(context, { ...state, status: "done" }),
      completed_at: new Date().toISOString(),
    })
    .eq("id", runId);

  const { data: sessions } = await sb
    .from("agent_channel_sessions")
    .select("id")
    .eq("parliament_run_id", runId)
    .in("status", ["running", "waiting"]);
  for (const s of sessions || []) {
    await completeSession(sb, s.id, "completed");
  }

  await logChannelAction(sb, {
    tenantId,
    agentId: null,
    runId,
    action: "parliament_synthesize",
    details: { conversation_id: conversationId },
  });
}

function fallbackSynthesis(state: ParliamentState): string {
  const living = livingSeats(state);
  const parts = living
    .map(
      (s) =>
        `**${s.provider}:** ${(s.round2 || s.round1 || "").slice(0, 1200)}`,
    )
    .join("\n\n");
  return (
    `סיכום פרלמנט (סינתזה חלקית — מודל הסיכום לא היה זמין):\n\n` +
    `1. מה מוסכם: ראו את התשובות למטה.\n` +
    `2. מה שנוי במחלוקת: לא הושווה אוטומטית.\n` +
    `3. ההמלצה: לדון ידנית אם יש פער מהותי.\n` +
    `4. פעולות המשך: כל כתיבה חיצונית דורשת אישור נפרד.\n\n` +
    parts
  );
}
