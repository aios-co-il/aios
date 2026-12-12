import type { ChannelProvider } from "../types.ts";
import { insertMessage, serviceClient } from "../store.ts";
import { launchParliamentSeat } from "../direct.ts";
import { rebuildCtx } from "./rebuild-ctx.ts";
import { loadRunningParliament } from "./running.ts";

export async function clarifyParliamentSeat(
  conversationId: string,
  provider: ChannelProvider,
  question: string,
): Promise<{ ok: true; status: string }> {
  const loaded = await loadRunningParliament(conversationId);
  if (!loaded.run || !loaded.state) {
    throw new Error("no running parliament");
  }
  const { run, state } = loaded;
  const ctx = await rebuildCtx(run, conversationId, state);
  const prompt =
    `PARLIAMENT CLARIFICATION from Carmen (chair).\n` +
    `Topic:\n${state.topic}\n\n` +
    `David / Carmen asks:\n${question}\n\n` +
    `Answer this clarification only. Read-only. Do not start another parliament.`;
  await launchParliamentSeat(ctx, provider, prompt, {
    runId: run.id,
    round: state.round,
  });
  await insertMessage(serviceClient(), {
    tenant_id: run.tenant_id,
    conversation_id: conversationId,
    role: "system",
    speaker: "carmen",
    channel: "parliament",
    content: `בקשת הבהרה מ-${provider}: ${question}`,
    event_type: "progress",
    correlation_id: run.id,
  });
  return { ok: true, status: "debating" };
}
