import type { Tables } from "../../database.types.ts";
import { markParliamentFailed, type ParliamentState } from "../logic.ts";
import { serviceClient } from "../store.ts";
import { stateFromRun } from "./state.ts";

/** The conversation's running parliament run and its state. */
export async function loadRunningParliament(conversationId: string): Promise<{
  sb: ReturnType<typeof serviceClient>;
  run: Tables<"agent_runs"> | null;
  state: ParliamentState | null;
}> {
  const sb = serviceClient();
  const { data: run } = await sb
    .from("agent_runs")
    .select("*")
    .eq("conversation_id", conversationId)
    .eq("trigger_source", "parliament")
    .eq("status", "running")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return { sb, run: run || null, state: run ? stateFromRun(run) : null };
}

/** Marks every seat that has not answered this round as skipped. */
export function skipSilentSeats(state: ParliamentState): ParliamentState {
  let next = state;
  for (const seat of Object.values(state.seats)) {
    const hasAnswer =
      state.round >= 2 ? !!(seat.round2 || seat.round1) : !!seat.round1;
    if (!hasAnswer && !seat.failed) {
      next = markParliamentFailed(
        next,
        seat.provider,
        "skipped — no answer in time",
      );
    }
  }
  return next;
}
