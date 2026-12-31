import { withTurnPictures } from "../attachments/picture-turn.ts";
import type { RunState } from "./state.ts";
import { capToolsForTarget } from "../llm/tool-cap.ts";
import { messagesForProvider } from "../stream-completion.ts";
import { canStreamCompletion } from "../stream-completion.ts";
import { pulseRefreshToolChoice } from "../pulse-refresh/routing.ts";
import { extractMeetingUrl } from "../../_shared/meeting-url.ts";
import { spotifyFirstRoundTools } from "./spotify-turn.ts";
import type { RunMessage, ToolApiEntries } from "./contracts.ts";

interface CompletionRequest {
  model: string;
  messages: Array<RunMessage>;
  temperature?: number;
  max_tokens?: number;
  tools?: ToolApiEntries;
  stream?: boolean;
  stream_options?: {
    include_usage: boolean;
  };
  tool_choice?:
    "required" | NonNullable<ReturnType<typeof pulseRefreshToolChoice>>;
}

/**
 * Builds the same round request anew for each provider retry. `forceTool` is false once a model
 * refused the forced tool of a Spotify turn.
 */
export function buildRoundPayload(
  run: RunState,
  round: number,
  forceTool = true,
): CompletionRequest {
  const cappedTools = capToolsForTarget(run.llm, run.toolsForAPI);
  const payload: CompletionRequest = {
    model: run.llm.model,
    messages: messagesForProvider(
      withTurnPictures(
        run.messages,
        run.pictureTurnAt,
        run.turnPictures,
        run.llm,
        run.pictureRefusers,
      ),
      run.llm.provider,
    ),
  };
  const temp = run.safeTemp ?? run.llm.temperature;

  if (temp !== undefined) {
    payload.temperature = temp;
  }

  if (run.llm.maxTokens) {
    payload.max_tokens = run.llm.maxTokens;
  }

  if (cappedTools.length > 0) {
    payload.tools = cappedTools;
  }

  // A chat that shows the reply live gets the text as the model writes it (AIO-509).
  const streamThisRound = !!run.input.emit && canStreamCompletion(run.llm);

  if (streamThisRound) {
    payload.stream = true;
    payload.stream_options = { include_usage: true };
  }

  if (
    round === 0 &&
    run.isStoredPulseRequest &&
    cappedTools.some((t) => t.function?.name === "get_latest_campaign_pulse")
  ) {
    payload.tool_choice = {
      type: "function",
      function: { name: "get_latest_campaign_pulse" },
    };
  }

  const refreshChoice = pulseRefreshToolChoice(
    run.pulseRefreshRoute,
    cappedTools,
  );

  if (round === 0 && refreshChoice) {
    payload.tool_choice = refreshChoice;
  }

  if (
    round === 0 &&
    extractMeetingUrl(String(run.command_text || "")) &&
    cappedTools.some((t) => t.function?.name === "join_meeting_for_client")
  ) {
    payload.tool_choice = {
      type: "function",
      function: { name: "join_meeting_for_client" },
    };
  }

  const spotifyOnly = spotifyFirstRoundTools(run, round, cappedTools);

  if (spotifyOnly) {
    payload.tools = spotifyOnly;
    if (forceTool) {
      payload.tool_choice = "required";
    }
  }

  return payload;
}
