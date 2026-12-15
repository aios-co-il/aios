import type { ChannelProvider, SendContext, SendResult } from "../types.ts";
import {
  markParliamentFailed,
  type ParliamentState,
  withParliamentContext,
} from "../logic.ts";
import { wrapDirectPrompt } from "../prompts.ts";
import type { serviceClient } from "../store.ts";
import { launchParliamentSeat } from "../direct.ts";

type Db = ReturnType<typeof serviceClient>;

/** Launches every seat on round 1 and stores which ones started. */
export async function launchRoundOne(
  sb: Db,
  ctx: SendContext,
  seats: Array<ChannelProvider>,
  state: ParliamentState,
  parent: { id: string; context: unknown },
): Promise<{
  results: Array<PromiseSettledResult<SendResult>>;
  nextState: ParliamentState;
}> {
  const round1 =
    wrapDirectPrompt({
      origin: "parliament",
      userText: ctx.content,
      history: ctx.history,
    }) +
    `\nQuick team round (max 5 bullets). Answer David directly. Read-only. You cannot see other seats.`;

  const results = await Promise.allSettled(
    seats.map((provider) =>
      launchParliamentSeat(ctx, provider, round1, {
        runId: parent.id,
        round: 1,
      }),
    ),
  );

  let nextState: ParliamentState = { ...state, seats: { ...state.seats } };
  results.forEach((r, i) => {
    const provider = seats[i];
    if (r.status === "fulfilled") {
      nextState.seats[provider] = {
        ...nextState.seats[provider],
        sessionId: r.value.session_id,
        provider,
      };
    } else {
      nextState = markParliamentFailed(
        nextState,
        provider,
        String((r as PromiseRejectedResult).reason?.message || r.reason),
      );
    }
  });
  await sb
    .from("agent_runs")
    .update({ context: withParliamentContext(parent.context, nextState) })
    .eq("id", parent.id);
  return { results, nextState };
}
