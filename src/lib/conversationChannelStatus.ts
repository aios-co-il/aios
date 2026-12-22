import { z } from "zod";

export const conversationChannelStatusSchema = z.enum([
  "idle",
  "streaming",
  "waiting_external",
  "debating",
  "error",
]);
export type ConversationChannelStatus = z.infer<
  typeof conversationChannelStatusSchema
>;
