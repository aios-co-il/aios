import {
  buildReviewPrompt,
  isParliamentSeat,
  livingSeats,
  withParliamentContext,
} from "../logic.ts";
import { insertMessage } from "../store.ts";
import { launchParliamentSeat } from "../direct.ts";
import { rebuildCtx } from "./rebuild-ctx.ts";
import { loadRunningParliament, skipSilentSeats } from "./running.ts";
import { synthesizeParliament } from "./synthesize.ts";

/** Skip silent seats and start round 2, or synthesize if already in review. */
export async function forceContinueParliament(
  conversationId: string,
): Promise<{ ok: true; status: string }> {
  const loaded = await loadRunningParliament(conversationId);
  if (!loaded.run || !loaded.state) {
    throw new Error("no running parliament");
  }
  const { sb, run } = loaded;
  let state = skipSilentSeats(loaded.state);
  await sb
    .from("agent_runs")
    .update({ context: withParliamentContext(run.context, state) })
    .eq("id", run.id);

  const living = livingSeats(state);
  if (
    state.status === "round1" &&
    state.max_rounds >= 2 &&
    living.some((s) => s.round1)
  ) {
    state = { ...state, round: 2, status: "round2" };
    await sb
      .from("agent_runs")
      .update({ context: withParliamentContext(run.context, state) })
      .eq("id", run.id);
    await insertMessage(sb, {
      tenant_id: run.tenant_id,
      conversation_id: conversationId,
      role: "system",
      speaker: "carmen",
      channel: "parliament",
      content: "סבב ביקורת — כל מושב מקבל את תשובות האחרים.",
      event_type: "progress",
      correlation_id: run.id,
    });
    const ctx = await rebuildCtx(run, conversationId, state);
    await Promise.allSettled(
      living
        .filter((s) => isParliamentSeat(s.provider))
        .map((s) =>
          launchParliamentSeat(
            ctx,
            s.provider,
            buildReviewPrompt(state, s.provider),
            {
              runId: run.id,
              round: 2,
            },
          ),
        ),
    );
    return { ok: true, status: "debating" };
  }

  await synthesizeParliament(
    run.id,
    run.tenant_id,
    conversationId,
    { ...state, status: "synthesizing" },
    run.context,
  );
  return { ok: true, status: "idle" };
}

export async function forceSynthesizeParliament(
  conversationId: string,
): Promise<{ ok: true; status: string }> {
  const loaded = await loadRunningParliament(conversationId);
  if (!loaded.run || !loaded.state) {
    throw new Error("no running parliament");
  }
  const { run, state } = loaded;
  const skipped = skipSilentSeats(state);
  await synthesizeParliament(
    run.id,
    run.tenant_id,
    conversationId,
    { ...skipped, status: "synthesizing" },
    run.context,
  );
  return { ok: true, status: "idle" };
}
