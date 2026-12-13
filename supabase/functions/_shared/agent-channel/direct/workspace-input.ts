import type { SendContext } from "../types.ts";
import { mintCallbackToken } from "../hmac.ts";
import {
  buildCallbackInstructions,
  buildCodexWorkspaceAgentInput,
  wrapDirectPrompt,
} from "../prompts.ts";
import type { WorkspaceProvider } from "../workspace-agent.ts";

/** The text a workspace agent run starts from, with the callback it answers through. */
export async function workspaceRunInput(args: {
  ctx: SendContext;
  provider: WorkspaceProvider;
  sessionId: string;
  extraPrompt?: string;
  parliament?: { runId: string; round: number };
}): Promise<string> {
  const { ctx, provider, extraPrompt, parliament } = args;
  const session = { id: args.sessionId };
  let input: string;
  if (provider === "codex" && !extraPrompt) {
    input = buildCodexWorkspaceAgentInput({
      userText: ctx.content,
      conversationId: ctx.conversationId,
      sessionId: session.id,
      tenantId: ctx.tenantId,
      parliamentRound: parliament?.round ?? null,
      attachments: ctx.attachments,
    });
  } else {
    const token = await mintCallbackToken({
      sessionId: session.id,
      conversationId: ctx.conversationId,
      tenantId: ctx.tenantId,
    });
    input =
      (extraPrompt ||
        wrapDirectPrompt({
          origin: provider,
          userText: ctx.content,
          history: ctx.history,
          attachments: ctx.attachments,
        })) +
      buildCallbackInstructions({
        origin: provider,
        conversationId: ctx.conversationId,
        sessionId: session.id,
        tenantId: ctx.tenantId,
        token,
        parliamentRound: parliament?.round,
        readOnly: !!parliament,
      });
  }
  return input;
}
