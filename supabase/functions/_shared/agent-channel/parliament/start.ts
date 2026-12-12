import type { SendContext, SendResult } from "../types.ts";
import {
  acceptedMessageFor,
  capabilitiesForProvider,
  isParliamentSeat,
  parliamentRounds,
  parliamentSeatsFromConfig,
  type ParliamentState,
} from "../logic.ts";
import { logChannelAction, serviceClient } from "../store.ts";
import { launchRoundOne } from "./round-one.ts";
import { reportStartFailures } from "./start-failures.ts";
import { openParliamentRun } from "./start-run.ts";

export async function startParliament(ctx: SendContext): Promise<SendResult> {
  const sb = serviceClient();
  const seats = parliamentSeatsFromConfig(ctx.route.config).filter(
    isParliamentSeat,
  );
  const maxRounds = parliamentRounds(ctx.route.config);
  const state: ParliamentState = {
    round: 1,
    max_rounds: maxRounds,
    seats: Object.fromEntries(seats.map((p) => [p, { provider: p }])),
    status: "round1",
    topic: ctx.content,
    tools: "read_only",
  };

  const parent = await openParliamentRun(sb, ctx, seats, state);
  const { results, nextState } = await launchRoundOne(
    sb,
    ctx,
    seats,
    state,
    parent,
  );
  const living = await reportStartFailures(sb, ctx, parent, nextState);

  await logChannelAction(sb, {
    tenantId: ctx.tenantId,
    agentId: ctx.agentId,
    runId: parent.id,
    action: "parliament_start",
    details: {
      conversation_id: ctx.conversationId,
      seats,
      living: living.map((s) => s.provider),
    },
  });

  const url = results.find(
    (r): r is PromiseFulfilledResult<SendResult> => r.status === "fulfilled",
  )?.value.external_url;
  return {
    ok: true,
    kind: "parliament",
    conversation_id: ctx.conversationId,
    run_id: parent.id,
    status: "debating",
    stream: false,
    accepted_message: acceptedMessageFor("parliament", url),
    external_url: url,
    capabilities: capabilitiesForProvider("parliament"),
  };
}
