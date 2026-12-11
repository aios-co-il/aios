import type { AgentResponse } from "./types.ts";

/**
 * The one call from trigger-automation to run-ai-agent. It always sends the
 * body prepareAgentRun returned, with the service key.
 */
export async function callRunAiAgent(agentRun: {
  body: unknown;
}): Promise<AgentResponse> {
  const agentUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/run-ai-agent`;
  const agentRes = await fetch(agentUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
    },
    body: JSON.stringify(agentRun.body),
  });
  return await agentRes.json();
}
