import { requestDevTaskSchema } from "./request-dev-task.ts";
import { askCursorSchema } from "./ask-cursor.ts";
import { generateCreativeSchema } from "./generate-creative.ts";
import { getCursorDirectSessionSchema } from "./get-cursor-direct-session.ts";
import { replyToCursorSessionSchema } from "./reply-to-cursor-session.ts";
import { replyToAiosSessionSchema } from "./reply-to-aios-session.ts";
import { replyToClaudeThreadSchema } from "./reply-to-claude-thread.ts";
import { listCursorTaskSessionsSchema } from "./list-cursor-task-sessions.ts";
import { getCursorTaskSessionSchema } from "./get-cursor-task-session.ts";
import { completeHumanTaskSchema } from "./complete-human-task.ts";
import { completeDevTaskSchema } from "./complete-dev-task.ts";

export const TOOLS = [
  requestDevTaskSchema,
  askCursorSchema,
  generateCreativeSchema,
  getCursorDirectSessionSchema,
  replyToCursorSessionSchema,
  replyToAiosSessionSchema,
  replyToClaudeThreadSchema,
  listCursorTaskSessionsSchema,
  getCursorTaskSessionSchema,
  completeHumanTaskSchema,
  completeDevTaskSchema,
];
