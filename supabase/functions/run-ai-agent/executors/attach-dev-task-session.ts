import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { attachDevTaskSession } from "../../_shared/dev-tasks.ts";

type AttachDevTaskSessionArgs = {
  dev_task_id: string;
  cursor_session_id: string;
  cursor_session_url?: string;
};

/** Preserves the existing attach_dev_task_session executor and side-effect order. */
export async function executeAttachDevTaskSession(
  args: AttachDevTaskSessionArgs,
  context: ToolExecutionContext,
) {
  const input = attachDevTaskSessionInputSchema.parse(args);

  const { supabase, tenantId, actorUserId } = context;

  const task = await attachDevTaskSession(supabase, {
    tenantId,
    taskId: String(args.dev_task_id),
    cursorSessionId: String(args.cursor_session_id),
    cursorSessionUrl: input.cursor_session_url,
    actorUserId,
  });
  return { task };
}

/** Fields consumed by attachDevTaskSession; parse once before executing the tool. */
const attachDevTaskSessionInputSchema = toolInputObjectSchema.pipe(
  z.object({
    cursor_session_url: optionalToolTextSchema,
  }),
);
