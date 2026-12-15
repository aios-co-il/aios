import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import type { ToolExecutionContext } from "../tool-context.ts";
import { attachDevTaskSession } from "../../_shared/dev-tasks.ts";

type AttachDevTaskSessionArgs = {
  dev_task_id: string;
  cursor_session_id: string;
  cursor_session_url?: string;
};

export async function executeAttachDevTaskSession(
  args: AttachDevTaskSessionArgs,
  context: ToolExecutionContext,
) {
  const input = attachDevTaskSessionInputSchema.parse(args);

  const { supabase, tenantId, actorUserId } = context;

  const task = await attachDevTaskSession(supabase, {
    tenantId,
    taskId: input.dev_task_id,
    cursorSessionId: input.cursor_session_id,
    cursorSessionUrl: input.cursor_session_url,
    actorUserId,
  });
  return { task };
}

const attachDevTaskSessionInputSchema = toolInputObjectSchema.pipe(
  z.object({
    dev_task_id: z.string(),
    cursor_session_id: z.string(),
    cursor_session_url: z.string().optional(),
  }),
);
