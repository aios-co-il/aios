import { agentMoodPrompt } from "../_shared/carmen/agent-mood.ts";
import type { PersonaSpeaker } from "../_shared/carmen/persona-speaker.ts";
import type { VoiceAgent } from "./agent-profile.ts";

/** The picked character's mood replaces Carmen's own for this caller. */
export function withPersonaMood(
  agent: VoiceAgent,
  speaker: PersonaSpeaker | null,
): VoiceAgent {
  const mood = speaker?.persona.mood;
  if (!mood) {
    return agent;
  }
  return {
    ...agent,
    profile: {
      ...agent.profile,
      moodPrompt: agentMoodPrompt(mood, agent.tenantId),
    },
  };
}
