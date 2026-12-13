import type { ChannelProvider, SendContext, SendResult } from "../types.ts";
import { launchCloudDirect } from "./cloud.ts";
import { launchWorkspaceAgent } from "./workspace.ts";

export async function launchParliamentSeat(
  ctx: SendContext,
  provider: ChannelProvider,
  prompt: string,
  parliament: { runId: string; round: number },
): Promise<SendResult> {
  if (provider === "codex" || provider === "chatgpt") {
    return launchWorkspaceAgent(ctx, provider, prompt, parliament);
  }
  if (provider === "cursor" || provider === "grok") {
    return launchCloudDirect(ctx, provider, prompt, parliament);
  }
  throw new Error(`Parliament seat not supported: ${provider}`);
}
