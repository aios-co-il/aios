import type { Json } from "../../_shared/database.types.ts";

/** The message's text, a voice note's transcript or its status, and the voice metadata. */
export type VoiceResolveResult = {
  messageText: string;
  isVoice: boolean;
  voiceMeta: Record<string, Json>;
};
