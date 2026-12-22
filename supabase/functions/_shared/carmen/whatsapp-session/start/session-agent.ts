import {
  orgAssistantName,
  personalAssistantName,
  orgDefaultAssistantName,
} from "../../assistant-name.ts";
import { findCarmenAgent } from "../find-carmen-agent.ts";
import type { CarmenTurn } from "../turn/contracts.ts";

/** The agent a new session runs, and the name it answers as on this line. */
export async function resolveSessionAgent(
  turn: CarmenTurn,
): Promise<{ agentId: string | null; agentName: string }> {
  const { supabase, automation, linePersona, ctx } = turn;
  let agentId = (automation.configuration?.agent_id ?? null) || null;
  let agentName = orgDefaultAssistantName(ctx.tenantId);
  if (!agentId) {
    const carmenAgent = await findCarmenAgent(supabase, ctx.tenantId);
    if (carmenAgent) {
      agentId = carmenAgent.id;
      agentName = orgAssistantName(carmenAgent, ctx.tenantId);
    }
  } else {
    const { data: agentRow } = await supabase
      .from("ai_agents")
      .select("name, metadata")
      .eq("id", agentId)
      .maybeSingle();
    if (agentRow) {
      agentName = orgAssistantName(agentRow, ctx.tenantId);
    }
  }
  // The line's character names the agent: the owner's on their own line
  // (AIO-592), the org's on the main line (AIO-654).
  agentName = personalAssistantName(linePersona?.displayName, agentName);
  return { agentId, agentName };
}
