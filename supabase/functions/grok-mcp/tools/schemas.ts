import { requestDevTaskSchema } from "./request-dev-task.ts";
import { askGrokSchema } from "./ask-grok.ts";
import { replyToAiosSessionSchema } from "./reply-to-aios-session.ts";

export const TOOLS = [
  requestDevTaskSchema,
  askGrokSchema,
  replyToAiosSessionSchema,
];
