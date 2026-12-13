import { createCloudAgent, followUpCloudAgent } from "../cursor-api.ts";
import {
  allowCreateNewCloudAgent,
  collectOpenChatIds,
  busyOpenChatMessage,
  missingOpenChatMessage,
  type OpenChatProvider,
} from "../sticky-agent.ts";
import type { serviceClient } from "../store.ts";
import { runtimeEnv } from "../../carmen-brain-flags.ts";

/**
 * Sends the prompt into an open Cursor chat of this tenant, or opens a new cloud agent when
 * none answers and creating one is allowed.
 */
export async function deliverToOpenCloudChat(args: {
  apiKey: string;
  sb: ReturnType<typeof serviceClient>;
  tenantId: string;
  provider: OpenChatProvider;
  sessionId?: string | null;
  prompt: string;
  name: string;
  modelId: string;
  envName?: string;
  allowCreate?: boolean;
  autoCreatePR?: boolean;
}): Promise<{ url: string; id: string; reused: boolean }> {
  const env = runtimeEnv();
  const candidates = await collectOpenChatIds(args.sb, {
    tenantId: args.tenantId,
    provider: args.provider,
    sessionId: args.sessionId,
    env,
  });

  let sawBusy: { id: string; url: string } | null = null;
  for (const agentId of candidates) {
    const outcome = await followUpCloudAgent(args.apiKey, agentId, args.prompt);
    if (outcome.kind === "ok") {
      return { id: outcome.id, url: outcome.url, reused: true };
    }
    if (outcome.kind === "busy") {
      sawBusy = outcome;
    }
  }

  const mayCreate = args.allowCreate ?? allowCreateNewCloudAgent(env);
  if (mayCreate) {
    return await createCloudAgent({
      apiKey: args.apiKey,
      promptText: args.prompt,
      name: args.name,
      modelId: args.modelId || undefined,
      envName: args.envName,
      autoCreatePR: args.autoCreatePR,
    });
  }

  if (sawBusy) {
    throw new Error(busyOpenChatMessage(args.provider, sawBusy.url));
  }
  throw new Error(missingOpenChatMessage(args.provider));
}
