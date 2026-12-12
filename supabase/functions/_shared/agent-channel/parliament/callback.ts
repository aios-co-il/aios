import type { ChannelProvider } from "../types.ts";
import {
  buildReviewPrompt,
  canAdvanceToReview,
  canSynthesize,
  isParliamentSeat,
  livingSeats,
  markParliamentFailed,
  recordParliamentAnswer,
  withParliamentContext,
} from "../logic.ts";
import { insertMessage, serviceClient } from "../store.ts";
import { launchParliamentSeat } from "../direct.ts";
import { rebuildCtx } from "./rebuild-ctx.ts";
import { stateFromRun } from "./state.ts";
import { synthesizeParliament } from "./synthesize.ts";

export async function onParliamentCallback(args: {
  tenantId: string;
  conversationId: string;
  origin: ChannelProvider;
  content: string;
  parliamentRunId?: string | null;
  round?: number | null;
}): Promise<void> {
  const sb = serviceClient();
  let runId = args.parliamentRunId || "";
  if (!runId) {
    const { data } = await sb
      .from("agent_runs")
      .select("id")
      .eq("conversation_id", args.conversationId)
      .eq("trigger_source", "parliament")
      .eq("status", "running")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    runId = data?.id || "";
  }
  if (!runId) {
    return;
  }

  const { data: run } = await sb
    .from("agent_runs")
    .select("*")
    .eq("id", runId)
    .maybeSingle();
  if (!run) {
    return;
  }
  let state = stateFromRun(run);
  if (!state) {
    return;
  }

  const round = args.round || state.round;
  state = recordParliamentAnswer(state, args.origin, args.content, round);
  await sb
    .from("agent_runs")
    .update({ context: withParliamentContext(run.context, state) })
    .eq("id", runId);

  if (
    canAdvanceToReview(state) &&
    state.max_rounds >= 2 &&
    state.status === "round1"
  ) {
    state = { ...state, round: 2, status: "round2" };
    await sb
      .from("agent_runs")
      .update({ context: withParliamentContext(run.context, state) })
      .eq("id", runId);
    await insertMessage(sb, {
      tenant_id: args.tenantId,
      conversation_id: args.conversationId,
      role: "system",
      speaker: "carmen",
      channel: "parliament",
      content: "סבב ביקורת — כל מושב מקבל את תשובות האחרים.",
      event_type: "progress",
      correlation_id: runId,
    });
    const ctx = await rebuildCtx(run, args.conversationId, state);
    const launches = livingSeats(state)
      .filter((s) => isParliamentSeat(s.provider))
      .map((s) =>
        launchParliamentSeat(
          ctx,
          s.provider,
          buildReviewPrompt(state, s.provider),
          { runId, round: 2 },
        ).catch(async (err) => {
          const failed = markParliamentFailed(
            state,
            s.provider,
            String(err?.message || err),
          );
          await sb
            .from("agent_runs")
            .update({ context: withParliamentContext(run.context, failed) })
            .eq("id", runId);
        }),
      );
    await Promise.allSettled(launches);
    return;
  }

  if (
    canSynthesize(state) &&
    state.status !== "synthesizing" &&
    state.status !== "done"
  ) {
    await synthesizeParliament(
      runId,
      args.tenantId,
      args.conversationId,
      { ...state, status: "synthesizing" },
      run.context,
    );
  }
}
