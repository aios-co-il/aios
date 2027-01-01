import type { FastLaneRequest } from "../fast-lane/request.ts";
import { phoneDoneNote } from "../phone-turn/done-note.ts";
import { replyKeyOf } from "./conversation-history.ts";
import type { RunState } from "./state.ts";

/** What both of the fast lane's starts tell it about the turn, whoever may take it afterwards. */
export function fastLaneTurn(
  run: RunState,
): Pick<
  FastLaneRequest,
  "agentName" | "phoneDone" | "replyKey" | "surface" | "openRouter"
> {
  return {
    agentName: run.agent.name || "כרמן",
    phoneDone: phoneDoneNote(run),
    replyKey: replyKeyOf(run),
    surface: run.input.surface,
    openRouter: run.input.internalTail,
  };
}
